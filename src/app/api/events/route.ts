import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import { DATA_DIR, EVENTS_FILE } from "@/lib/server/eventsFile";
import { getSupabaseServer } from "@/lib/supabase";

export const runtime = "nodejs";

/** Append-only behavioural event log (writes to Supabase on Vercel/cloud + local JSONL fallback). */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const e = JSON.parse(raw);
    if (!e?.type || !e?.learnerId) return NextResponse.json({ ok: false }, { status: 400 });
    const clean = {
      learnerId: String(e.learnerId).slice(0, 64),
      path: e.path ? String(e.path).slice(0, 16) : undefined,
      ageBand: e.ageBand ? String(e.ageBand).slice(0, 8) : undefined,
      type: String(e.type).slice(0, 40),
      props: typeof e.props === "object" && e.props ? e.props : {},
      at: e.at ? String(e.at).slice(0, 40) : new Date().toISOString(),
      receivedAt: new Date().toISOString(),
    };

    const sb = getSupabaseServer();
    if (sb) {
      await sb
        .from("verse_events")
        .insert({
          learner_id: clean.learnerId,
          path: clean.path ?? null,
          age_band: clean.ageBand ?? null,
          type: clean.type,
          props: clean.props,
          at: clean.at,
          received_at: clean.receivedAt,
        })
        .then(() => {}, () => {});
    }

    // Local JSONL fallback (ignored safely on read-only serverless environments like Vercel)
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.appendFile(EVENTS_FILE, JSON.stringify(clean) + "\n", "utf8");
    } catch {
      // read-only FS on Vercel is expected when Supabase is active
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
