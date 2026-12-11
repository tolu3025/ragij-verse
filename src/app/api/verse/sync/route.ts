import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer, SUPABASE_URL } from "@/lib/supabase";

export const runtime = "nodejs";

/** Fetch learner state from Supabase by learnerId. */
export async function GET(req: NextRequest) {
  const learnerId = req.nextUrl.searchParams.get("learnerId")?.trim();
  if (!learnerId) {
    return NextResponse.json({ ok: false, error: "learnerId required" }, { status: 400 });
  }
  const sb = getSupabaseServer();
  if (!sb) {
    return NextResponse.json({ ok: true, connected: false, url: SUPABASE_URL, state: null });
  }
  const { data, error } = await sb
    .from("verse_profiles")
    .select("state, updated_at")
    .eq("learner_id", learnerId)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, connected: true, error: error.message }, { status: 200 });
  }
  return NextResponse.json({ ok: true, connected: true, state: data?.state ?? null, updatedAt: data?.updated_at ?? null });
}

/** Sync learner profile, XP, badges, and progress to Supabase (Vercel-safe). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const state = body?.state;
    const profile = state?.profile;
    if (!profile?.learnerId) {
      return NextResponse.json({ ok: false, error: "profile.learnerId required" }, { status: 400 });
    }

    const sb = getSupabaseServer();
    if (!sb) {
      return NextResponse.json({ ok: true, synced: false, reason: "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY" });
    }

    const { error } = await sb.from("verse_profiles").upsert(
      {
        learner_id: String(profile.learnerId).slice(0, 64),
        nickname: String(profile.nickname || "Explorer").slice(0, 48),
        campus: profile.campus ? String(profile.campus).slice(0, 80) : null,
        path: profile.path ? String(profile.path).slice(0, 24) : null,
        age_band: profile.ageBand ? String(profile.ageBand).slice(0, 16) : null,
        xp: typeof state.xp === "number" ? state.xp : 0,
        badges: Array.isArray(state.badges) ? state.badges : [],
        completed: state.completed && typeof state.completed === "object" ? state.completed : {},
        state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "learner_id" }
    );

    if (error) {
      return NextResponse.json({ ok: false, synced: false, error: error.message }, { status: 200 });
    }
    return NextResponse.json({ ok: true, synced: true });
  } catch {
    return NextResponse.json({ ok: false, synced: false }, { status: 400 });
  }
}
