"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { GameIcon } from "@/components/GameIcon";
import { AnimatedBadge } from "@/components/AnimatedBadge";
import { VerseCompanion } from "@/components/VerseCompanion";
import { TRACKS } from "@/lib/missions";
import { updateState, useVerseState } from "@/lib/store";

const GUIDED_TIERS = [
  {
    tier: "Beginner",
    title: "Digital Identity Card",
    desc: "Build and style your own responsive creator card in HTML & CSS.",
    missionId: "MSN-WEB-001",
    track: "Web Development" as const,
    projectId: "PRJ-WEB-001",
  },
  {
    tier: "Intermediate",
    title: "Accessible Music Player UI",
    desc: "Rescue a cluttered app screen with WCAG AA contrast and an 8px spatial grid.",
    missionId: "MSN-DES-001",
    track: "Design & Creative Technology" as const,
    projectId: "PRJ-DES-001",
  },
  {
    tier: "Intermediate",
    title: "Campus Delivery Route Engine",
    desc: "Model campus hostels as a weighted graph and beat rush-hour congestion.",
    missionId: "MSN-DAT-001",
    track: "Data & Algorithms" as const,
    projectId: "PRJ-DAT-001",
  },
  {
    tier: "Advanced",
    title: "Resilient 10k-User Cloud Blueprint",
    desc: "Design a fault-tolerant Load Balancer + Redis + Read Replica architecture.",
    missionId: "MSN-SYS-001",
    track: "Systems Architecture" as const,
    projectId: "PRJ-SYS-001",
  },
  {
    tier: "Expert",
    title: "Zero Double-Debit Fintech API",
    desc: "Architect an idempotent wallet payment pipeline that survives 3G retries.",
    missionId: "MSN-SYS-002",
    track: "Systems Architecture" as const,
    projectId: "PRJ-SYS-002",
  },
];

const PEER_SHOWCASE = [
  {
    id: "peer-1",
    author: "Tomiwa A.",
    campus: "UNILAG",
    title: "Lagos Bus Fare Estimator",
    track: "Data & Algorithms" as const,
    summary: "Weighted graph calculator estimating danfo + BRT routes between Yaba, Akoka, and Victoria Island.",
    specs: ["4-node weighted graph", "Peak vs off-peak traffic multipliers", "Built after MSN-DAT-001"],
    applause: 34,
  },
  {
    id: "peer-2",
    author: "Zainab M.",
    campus: "OAU Ife",
    title: "Student Phish-Check Browser Card",
    track: "Cybersecurity" as const,
    summary: "Interactive root-domain highlighter helping freshers spot fake portal links in WhatsApp groups.",
    specs: ["Root domain parser", "Zero-trust 3-step checklist", "Built after MSN-SEC-001"],
    applause: 47,
  },
  {
    id: "peer-3",
    author: "Chidi O.",
    campus: "UNIOSUN",
    title: "Hostel Laundry Queue Tracker",
    track: "Web Development" as const,
    summary: "Mobile-first identity & status card showing available machines in real time.",
    specs: ["Clean CSS Box Model", "8px grid tokens", "Built after MSN-WEB-001"],
    applause: 29,
  },
  {
    id: "peer-4",
    author: "Amina K.",
    campus: "ABU Zaria",
    title: "Offline Farm Soil Logger Spec",
    track: "Systems Architecture" as const,
    summary: "Local SQLite + Outbox Sync Queue blueprint tested across 2 simulated field tablets with 0% data loss.",
    specs: ["Field-level CRDT merge", "Zero-signal resilience", "Built after MSN-SYS-003"],
    applause: 52,
  },
];

export default function ProjectsPage() {
  const router = useRouter();
  const [s] = useVerseState();
  const [campusFilter, setCampusFilter] = useState("All");

  useEffect(() => {
    if (s !== null && !s.profile) router.replace("/quiz");
  }, [s, router]);

  if (!s || !s.profile) return null;

  const applauded = new Set(s.applaudedProjects ?? []);
  const toggleApplause = (id: string) => {
    updateState((st) => {
      const cur = new Set(st.applaudedProjects ?? []);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      st.applaudedProjects = Array.from(cur);
    });
  };

  const campuses = ["All", ...Array.from(new Set(PEER_SHOWCASE.map((p) => p.campus)))];
  const visiblePeers = campusFilter === "All" ? PEER_SHOWCASE : PEER_SHOWCASE.filter((p) => p.campus === campusFilter);

  return (
    <PathTheme>
      <div className="shell">
        <TopBar />

        <main style={{ display: "grid", gap: 22 }}>
          <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div className="eyebrow" style={{ color: "var(--path)" }}>
                RAGIH PROJECTS · THE CREATION LAYER (§17)
              </div>
              <h1 className="h2" style={{ marginTop: 6 }}>
                Build things that prove what you know.
              </h1>
              <p className="muted" style={{ margin: 0, maxWidth: "60ch", lineHeight: 1.5 }}>
                The goal isn’t watching 42 lessons — it’s shipping real artifacts. Every mission’s CREATE step adds a
                project or engineering blueprint to your portfolio.
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="mono" style={{ fontSize: 32, fontWeight: 800, color: "var(--path)" }}>
                {s.projects.length}
              </div>
              <div className="eyebrow">SHIPPED BY YOU</div>
            </div>
          </section>

          {/* Your Shipped Projects */}
          <section className="card">
            <div className="eyebrow" style={{ marginBottom: 12 }}>
              YOUR SHIPPED PROJECTS ({s.projects.length})
            </div>
            {s.projects.length ? (
              <div className="grid-2">
                {s.projects.map((proj) => {
                  const tm = proj.track && proj.track in TRACKS ? TRACKS[proj.track as keyof typeof TRACKS] : null;
                  return (
                    <div key={proj.id} className="card" style={{ padding: 16, background: "var(--ink)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 8 }}>
                        <div>
                          <div className="eyebrow" style={{ color: tm?.color ?? "var(--muted)" }}>
                            {proj.id} {proj.track ? `· ${proj.track}` : ""}
                          </div>
                          <b style={{ fontSize: 17 }}>{proj.title}</b>
                        </div>
                        <Link href={`/mission/${proj.missionId}`} className="btn ghost sm">
                          Open Mission
                        </Link>
                      </div>
                      {proj.badge && (
                        <div style={{ marginBottom: 10 }}>
                          <AnimatedBadge name={proj.badge} earned size="sm" />
                        </div>
                      )}
                      {proj.html ? (
                        <iframe className="project-frame" sandbox="allow-scripts" srcDoc={proj.html} title={proj.title} />
                      ) : (
                        <>
                          {proj.summary && <p className="muted" style={{ fontSize: 14, margin: "6px 0 0" }}>{proj.summary}</p>}
                          {proj.specs && (
                            <ul className="blueprint-specs">
                              {proj.specs.map((sp, i) => (
                                <li key={i}>{sp}</li>
                              ))}
                            </ul>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <p className="muted" style={{ margin: 0 }}>
                  You haven’t shipped a project yet — pick a guided project track below to build your first one in 10 minutes!
                </p>
                <Link href="/mission/MSN-WEB-001" className="btn path sm">
                  <GameIcon name="fa-rocket" /> Build Digital Identity Card <GameIcon name="fa-arrow-right" />
                </Link>
              </div>
            )}
          </section>

          {/* Beginner -> Expert Project Ladder (§17) */}
          <section className="card">
            <div className="eyebrow" style={{ marginBottom: 12 }}>
              PROJECT LADDER · BEGINNER <GameIcon name="fa-arrow-right" /> EXPERT
            </div>
            <div className="mission-list">
              {GUIDED_TIERS.map((g) => {
                const tm = TRACKS[g.track];
                const built = s.projects.some((p) => p.missionId === g.missionId);
                return (
                  <Link key={g.projectId} href={`/mission/${g.missionId}`} className={`mission-row ${built ? "done" : ""}`}>
                    <span className="n">
                      <GameIcon name={built ? "fa-circle-check" : tm.icon} color={built ? "var(--mint)" : tm.color} glow />
                    </span>
                    <div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <b>{g.title}</b>
                        <span className="tag">{g.tier}</span>
                      </div>
                      <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                        {g.desc}
                      </div>
                    </div>
                    <span className={`tag ${built ? "mint" : "amber"}`}>
                      {built ? (
                        <>
                          Built <GameIcon name="fa-check" />
                        </>
                      ) : (
                        <>
                          Build <GameIcon name="fa-arrow-right" />
                        </>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Peer Showcase: "Someone at my university just built this" (§20) */}
          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div>
                <div className="eyebrow" style={{ color: "var(--sky)" }}>
                  PEER SHOWCASE · “SOMEONE AT MY UNIVERSITY JUST BUILT THIS”
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {campuses.map((c) => (
                  <button key={c} type="button" className={`filter-pill ${campusFilter === c ? "on" : ""}`} onClick={() => setCampusFilter(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              {visiblePeers.map((peer) => {
                const tm = TRACKS[peer.track];
                const liked = applauded.has(peer.id);
                return (
                  <div key={peer.id} className="card" style={{ padding: 16, background: "var(--ink)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <div>
                        <div className="eyebrow" style={{ color: tm.color }}>
                          <GameIcon name={tm.icon} /> {peer.track}
                        </div>
                        <b style={{ fontSize: 17, display: "block", marginTop: 4 }}>{peer.title}</b>
                        <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                          by {peer.author} · <b style={{ color: "var(--text)" }}>{peer.campus}</b>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`chip-btn ${liked ? "on" : ""}`}
                        onClick={() => toggleApplause(peer.id)}
                      >
                        <GameIcon name="fa-hands-clapping" /> {peer.applause + (liked ? 1 : 0)}
                      </button>
                    </div>
                    <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, margin: "10px 0 0" }}>
                      {peer.summary}
                    </p>
                    <ul className="blueprint-specs">
                      {peer.specs.map((sp) => (
                        <li key={sp}>{sp}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        <VerseCompanion quickPrompts={["Help me pick my first project", "Give me a project idea for my campus", "Show me a visual of offline sync"]} />
      </div>
    </PathTheme>
  );
}
