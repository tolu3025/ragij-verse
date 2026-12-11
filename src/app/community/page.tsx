"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { GameIcon } from "@/components/GameIcon";
import { VerseCompanion } from "@/components/VerseCompanion";
import { updateState, useVerseState } from "@/lib/store";

const CAMPUS_WEEKS = [
  { week: 1, title: "Logic Challenge", icon: "fa-robot", status: "done", missionId: "MSN-SWE-002" },
  { week: 2, title: "Web Challenge", icon: "fa-globe", status: "live", missionId: "MSN-WEB-001" },
  { week: 3, title: "AI Challenge", icon: "fa-brain", status: "upcoming", missionId: "MSN-AI-001" },
  { week: 4, title: "Innovation Challenge", icon: "fa-rocket", status: "upcoming", missionId: "MSN-SYS-001" },
];

const BASE_LEADERBOARD = [
  { campus: "UNILAG", students: 148, xp: 42800 },
  { campus: "OAU Ife", students: 131, xp: 39450 },
  { campus: "UNIOSUN", students: 112, xp: 34900 },
  { campus: "University of Ibadan", students: 104, xp: 33200 },
  { campus: "Covenant University", students: 89, xp: 29800 },
  { campus: "FUTA", students: 76, xp: 24600 },
  { campus: "ABU Zaria", students: 71, xp: 22950 },
];

const COMMUNITY_CHALLENGES = [
  {
    id: "chg-phish",
    title: "Weekend Phish Hunt",
    desc: "Dissect the spoofed campus portal and publish your 3-point Zero-Trust student protocol.",
    reward: "+200 XP · Phish Hunter badge",
    href: "/mission/MSN-SEC-001",
    participants: 214,
  },
  {
    id: "chg-budget",
    title: "₦50,000 Cloud Budget Sprint",
    desc: "Beat 80ms latency without spending an extra naira on cloud compute.",
    reward: "+220 XP · Latency Surgeon badge",
    href: "/mission/MSN-ENG-001",
    participants: 163,
  },
  {
    id: "chg-cbt",
    title: "Friday 10-Question Systems CBT",
    desc: "Score 80%+ on a rapid-fire 5-minute Multiple Choice + True/False CBT.",
    reward: "+150 XP Mastery Bonus",
    href: "/cbt?topic=Systems+Architecture+%26+Scaling",
    participants: 309,
  },
];

export default function CommunityPage() {
  const router = useRouter();
  const [s] = useVerseState();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (s !== null && !s.profile) router.replace("/quiz");
  }, [s, router]);

  if (!s || !s.profile) return null;

  const myCampus = s.profile.campus || "UNILAG";
  const joined = new Set(s.joinedChallenges ?? []);

  // Dynamically add the learner's live XP to their selected campus!
  const leaderboard = BASE_LEADERBOARD.map((row) =>
    row.campus === myCampus ? { ...row, xp: row.xp + s.xp, isMine: true } : { ...row, isMine: false }
  ).sort((a, b) => b.xp - a.xp);

  const ragih1000Count = 742 + (s.visitDays.length > 0 ? 1 : 0);
  const ragih1000Pct = Math.min(100, Math.round((ragih1000Count / 1000) * 100));

  const copyInvite = () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/quiz` : "http://localhost:3000/quiz";
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleJoin = (id: string) => {
    updateState((st) => {
      const set = new Set(st.joinedChallenges ?? []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      st.joinedChallenges = Array.from(set);
    });
  };

  return (
    <PathTheme>
      <div className="shell">
        <TopBar />

        <main style={{ display: "grid", gap: 22 }}>
          {/* RAGIH Campus Challenge Hero (§21) */}
          <section className="mission-hero" style={{ minHeight: 200 }}>
            <div className="code">RAGIH CAMPUS CHALLENGE · 4-WEEK INTER-UNIVERSITY LEAGUE (§21)</div>
            <h1 className="h2" style={{ fontSize: "clamp(26px, 3.6vw, 38px)", marginTop: 8 }}>
              Represent <span style={{ color: "var(--amber)" }}>{myCampus}</span> on the Campus Leaderboard
            </h1>
            <p style={{ maxWidth: "58ch", color: "#d6d3cc", lineHeight: 1.55, margin: "6px 0 16px" }}>
              Every mission, CBT, and project you complete automatically adds XP to your university. Change your campus
              anytime in your Account settings.
            </p>
            <div className="week-grid">
              {CAMPUS_WEEKS.map((w) => (
                <Link key={w.week} href={`/mission/${w.missionId}`} className={`week-card ${w.status}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="eyebrow">WEEK {w.week}</span>
                    <span className={`tag ${w.status === "live" ? "amber" : w.status === "done" ? "mint" : ""}`}>
                      {w.status === "live" ? "LIVE NOW" : w.status === "done" ? "Open" : "Preview"}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                    <GameIcon name={w.icon} color="var(--path)" /> {w.title}
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Leaderboard + RAGIH 1,000 Experiment (§21 & §23) */}
          <div className="grid-2">
            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div className="eyebrow">UNIVERSITY LEADERBOARD</div>
                <Link href="/me" className="muted" style={{ fontSize: 12 }}>
                  Campus: <b style={{ color: "var(--amber)" }}>{myCampus}</b> (edit)
                </Link>
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {leaderboard.map((row, idx) => (
                  <div key={row.campus} className={`leader-row ${row.isMine ? "mine" : ""}`}>
                    <span className="mono rank">#{idx + 1}</span>
                    <div>
                      <b>{row.campus}</b>
                      {row.isMine && <span className="tag amber" style={{ marginLeft: 8 }}>You (+{s.xp} XP)</span>}
                      <div className="muted" style={{ fontSize: 12 }}>
                        {row.students} active creators
                      </div>
                    </div>
                    <span className="mono" style={{ fontWeight: 700, color: idx === 0 ? "var(--amber)" : "var(--text)" }}>
                      {row.xp.toLocaleString()} XP
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
              {/* RAGIH 1,000 Experiment (§23) */}
              <section className="card discovery">
                <div className="eyebrow" style={{ color: "var(--sky)" }}>
                  RAGIH 1,000 · SHARED DISCOVERY EXPERIMENT (§23)
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 8 }}>
                  <b style={{ fontSize: 40, letterSpacing: "-0.03em" }}>{ragih1000Count}</b>
                  <span className="muted">/ 1,000 explorers discovered their tech path</span>
                </div>
                <div className="mini-bar" style={{ height: 10, margin: "12px 0" }}>
                  <i style={{ width: `${ragih1000Pct}%`, background: "linear-gradient(90deg, var(--violet), var(--amber))" }} />
                </div>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, margin: "0 0 14px" }}>
                  1,000 people. One assessment. One shared discovery. Invite a friend to take the 60-second VERSE quiz
                  and earn campus points together.
                </p>
                <button type="button" className="btn path sm" onClick={copyInvite}>
                  <GameIcon name={copied ? "fa-check" : "fa-share-nodes"} /> {copied ? "Invite link copied!" : "Copy RAGIH 1,000 invite link"}
                </button>
              </section>

              {/* Ambassador Program (§22) */}
              <section className="card">
                <div className="eyebrow" style={{ color: "var(--mint)" }}>
                  RAGIH AMBASSADOR SYSTEM (§22)
                </div>
                <h2 className="h2" style={{ fontSize: 21, marginTop: 6 }}>
                  Facilitate VERSE on your campus
                </h2>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, margin: "6px 0 14px" }}>
                  Ambassadors host VERSE discovery sessions, campus challenges, assessment drives, and project showcases
                  inside universities, secondary schools, and tech clubs.
                </p>
                {s.ambassadorApplied ? (
                  <div className="feedback ok">
                    <GameIcon name="fa-circle-check" /> You’re on the RAGIH Campus Ambassador interest list for{" "}
                    <b>{myCampus}</b>!
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() =>
                      updateState((st) => {
                        st.ambassadorApplied = true;
                      })
                    }
                  >
                    <GameIcon name="fa-bullhorn" color="var(--mint)" /> Apply as {myCampus} Ambassador
                  </button>
                )}
              </section>
            </div>
          </div>

          {/* Community & Friend Challenges (§20) */}
          <section className="card">
            <div className="eyebrow" style={{ marginBottom: 12 }}>
              ACTIVE COMMUNITY CHALLENGES
            </div>
            <div className="mission-list">
              {COMMUNITY_CHALLENGES.map((c) => {
                const isJoined = joined.has(c.id);
                return (
                  <div key={c.id} className="mission-row">
                    <span className="n">
                      <GameIcon name="fa-fire" color="var(--amber)" glow />
                    </span>
                    <div>
                      <b>{c.title}</b>
                      <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                        {c.desc}
                      </div>
                      <div className="mono muted" style={{ fontSize: 11, marginTop: 4 }}>
                        {c.reward} · {c.participants + (isJoined ? 1 : 0)} joined
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className={`btn sm ${isJoined ? "ghost" : "path"}`} onClick={() => toggleJoin(c.id)}>
                        {isJoined ? "Joined ✓" : "Join"}
                      </button>
                      <Link href={c.href} className="btn ghost sm">
                        Play <GameIcon name="fa-arrow-right" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        <VerseCompanion quickPrompts={["How do I earn campus points?", "Test me with a 10-question CBT", "Which community challenge should I join?"]} />
      </div>
    </PathTheme>
  );
}
