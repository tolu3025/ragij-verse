import { promises as fs } from "fs";
import Link from "next/link";
import { GameIcon } from "@/components/GameIcon";
import { EVENTS_FILE } from "@/lib/server/eventsFile";
import { getSupabaseServer } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface EventRow {
  learnerId: string;
  path?: string;
  ageBand?: string;
  type: string;
  props?: Record<string, unknown>;
  at: string;
}

async function readEvents(): Promise<EventRow[]> {
  const sb = getSupabaseServer();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("verse_events")
        .select("learner_id, path, age_band, type, props, at")
        .order("at", { ascending: true })
        .limit(5000);
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((r) => ({
          learnerId: String(r.learner_id),
          path: r.path ?? undefined,
          ageBand: r.age_band ?? undefined,
          type: String(r.type),
          props: (r.props as Record<string, unknown>) ?? {},
          at: String(r.at),
        }));
      }
    } catch {
      // fall through to local file
    }
  }
  try {
    const raw = await fs.readFile(EVENTS_FILE, "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line) as EventRow;
        } catch {
          return null;
        }
      })
      .filter((x): x is EventRow => !!x);
  } catch {
    return [];
  }
}

function dayOf(iso: string) {
  return iso.slice(0, 10);
}

function daysBetween(a: string, b: string) {
  return Math.round((new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime()) / 86400000);
}

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const sp = await searchParams;
  const required = process.env.INSIGHTS_KEY;
  if (required && sp.key !== required) {
    return (
      <div className="shell" style={{ paddingTop: 60 }}>
        <div className="card" style={{ maxWidth: 480, margin: "0 auto" }}>
          <div className="eyebrow">RESTRICTED</div>
          <h1 className="h2">Insights key required</h1>
          <p className="muted">Append ?key=... matching INSIGHTS_KEY in your environment.</p>
        </div>
      </div>
    );
  }

  const events = await readEvents();
  const learners = new Map<string, { firstDay: string; days: Set<string>; path?: string; types: Set<string> }>();

  let voiceSessions = 0;
  let voiceTurns = 0;
  let chatMessages = 0;
  let under13Blocked = 0;
  const pathCounts: Record<string, number> = {};

  for (const e of events) {
    if (e.type === "voice_session_started") voiceSessions++;
    if (e.type === "voice_turn") voiceTurns++;
    if (e.type === "chat_message") chatMessages++;
    if (e.type === "quiz_blocked_under13") under13Blocked++;
    if (e.learnerId === "anonymous") continue;

    const d = dayOf(e.at);
    let rec = learners.get(e.learnerId);
    if (!rec) {
      rec = { firstDay: d, days: new Set([d]), path: e.path, types: new Set([e.type]) };
      learners.set(e.learnerId, rec);
    } else {
      if (d < rec.firstDay) rec.firstDay = d;
      rec.days.add(d);
      if (e.path) rec.path = e.path;
      rec.types.add(e.type);
    }
  }

  const totalLearners = learners.size;
  let completedM1 = 0;
  let savedProject = 0;
  let d1Retained = 0;
  let d7Retained = 0;

  learners.forEach((rec) => {
    if (rec.path) pathCounts[rec.path] = (pathCounts[rec.path] ?? 0) + 1;
    if (rec.types.has("mission_completed")) completedM1++;
    if (rec.types.has("project_saved")) savedProject++;
    const offsets = Array.from(rec.days).map((d) => daysBetween(rec.firstDay, d));
    if (offsets.some((o) => o >= 1)) d1Retained++;
    if (offsets.some((o) => o >= 7)) d7Retained++;
  });

  const pct = (n: number) => (totalLearners ? `${Math.round((n / totalLearners) * 100)}%` : "—");

  return (
    <div className="shell" style={{ paddingTop: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <div>
          <div className="eyebrow">VERSE PROTOTYPE · VALIDATION METRICS (§31)</div>
          <h1 className="h2">Are people voluntarily returning?</h1>
        </div>
        <Link href="/verse" className="btn ghost sm">
          <GameIcon name="fa-arrow-left" /> Back to app
        </Link>
      </div>

      <section className="stats" style={{ marginBottom: 22 }}>
        <div className="card stat">
          <div className="eyebrow">LEARNERS</div>
          <b>{totalLearners}</b>
          <span className="muted" style={{ fontSize: 12 }}>
            {under13Blocked} under-13 gated
          </span>
        </div>
        <div className="card stat">
          <div className="eyebrow">FINISHED ≥1 MISSION</div>
          <b>{pct(completedM1)}</b>
          <span className="muted" style={{ fontSize: 12 }}>
            {completedM1} of {totalLearners} · {savedProject} shipped project
          </span>
        </div>
        <div className="card stat">
          <div className="eyebrow">RETURNED DAY 1+</div>
          <b style={{ color: "var(--mint)" }}>{pct(d1Retained)}</b>
          <span className="muted" style={{ fontSize: 12 }}>
            {d1Retained} returned on a later day
          </span>
        </div>
        <div className="card stat">
          <div className="eyebrow">RETURNED DAY 7+</div>
          <b style={{ color: "var(--amber)" }}>{pct(d7Retained)}</b>
          <span className="muted" style={{ fontSize: 12 }}>
            target: ≥ 25%
          </span>
        </div>
      </section>

      <div className="grid-2" style={{ marginBottom: 22 }}>
        <section className="card">
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            VOICE &amp; COMPANION ENGAGEMENT
          </div>
          <table className="table">
            <tbody>
              <tr>
                <td>Realtime voice sessions started</td>
                <td className="mono">{voiceSessions}</td>
              </tr>
              <tr>
                <td>Voice turns spoken</td>
                <td className="mono">{voiceTurns}</td>
              </tr>
              <tr>
                <td>Typed messages sent</td>
                <td className="mono">{chatMessages}</td>
              </tr>
              <tr>
                <td>Total events logged</td>
                <td className="mono">{events.length}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            PATHS DISCOVERED
          </div>
          <table className="table">
            <tbody>
              {["builder", "creative", "guardian", "pattern"].map((p) => (
                <tr key={p}>
                  <td style={{ textTransform: "capitalize" }}>{p}</td>
                  <td className="mono">{pathCounts[p] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card">
        <div className="eyebrow" style={{ marginBottom: 12 }}>
          RECENT EVENTS (LATEST 25)
        </div>
        {events.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Learner</th>
                <th>Event</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {events
                .slice(-25)
                .reverse()
                .map((e, i) => (
                  <tr key={i}>
                    <td className="mono muted">{e.at.replace("T", " ").slice(0, 19)}</td>
                    <td className="mono">{e.learnerId.slice(0, 8)}</td>
                    <td>{e.type}</td>
                    <td className="mono muted">{JSON.stringify(e.props ?? {})}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No events yet. Take the quiz and play a mission — events appear here immediately.
          </p>
        )}
      </section>
    </div>
  );
}
