import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import { DATA_DIR, EVENTS_FILE } from "@/lib/server/eventsFile";

export const runtime = "nodejs";

/** Append-only behavioural event log for the prototype test. */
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
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.appendFile(EVENTS_FILE, JSON.stringify(clean) + "\n", "utf8");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
