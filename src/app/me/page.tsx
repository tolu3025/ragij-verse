"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { GameIcon } from "@/components/GameIcon";
import { AnimatedBadge } from "@/components/AnimatedBadge";
import { VerseCompanion } from "@/components/VerseCompanion";
import { PLAYABLE_MISSIONS, TRACKS, missionById, type TrackName } from "@/lib/missions";
import { PATHS } from "@/lib/quiz";
import { DEFAULT_SETTINGS, levelFor, missionProgress, resetState, updateState, useVerseState } from "@/lib/store";
import type { AccountSettings, Experience, Goal } from "@/lib/types";

const CAMPUSES = [
  "UNILAG",
  "OAU Ife",
  "UNIOSUN",
  "University of Ibadan",
  "Covenant University",
  "FUTA",
  "ABU Zaria",
  "UNILORIN",
  "LASU",
  "Self-Taught / Independent",
];

type Tab = "profile" | "account" | "memory";

export default function ProfilePage() {
  const router = useRouter();
  const [s] = useVerseState();
  const [tab, setTab] = useState<Tab>("profile");
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState("");
  const [campus, setCampus] = useState("UNILAG");
  const [bio, setBio] = useState("");
  const [goal, setGoal] = useState<Goal>("curious");
  const [experience, setExperience] = useState<Experience>("none");
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (s !== null && !s.profile) router.replace("/quiz");
  }, [s, router]);

  useEffect(() => {
    if (!s?.profile) return;
    setNickname(s.profile.nickname);
    setCampus(s.profile.campus || "UNILAG");
    setBio(s.profile.bio || "");
    setGoal(s.profile.goal);
    setExperience(s.profile.experience);
  }, [s?.profile]);

  if (!s || !s.profile) return null;

  const p = s.profile;
  const path = PATHS[p.path];
  const lvl = levelFor(s.xp);
  const settings: AccountSettings = { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) };
  const completedIds = Object.keys(s.completed);
  const completedTasksCount = Object.keys(s.completedTasks).length;
  const concepts = Array.from(new Set(completedIds.flatMap((id) => missionById(id)?.core_concepts ?? [])));
  const tracksList = Array.from(new Set(PLAYABLE_MISSIONS.map((m) => m.track))) as TrackName[];

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateState((st) => {
      if (!st.profile) return;
      st.profile.nickname = nickname.trim().slice(0, 24) || st.profile.nickname;
      st.profile.campus = campus;
      st.profile.bio = bio.trim().slice(0, 140);
      st.profile.goal = goal;
      st.profile.experience = experience;
    });
    setEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const patchSettings = (patch: Partial<AccountSettings>) => {
    updateState((st) => {
      st.settings = { ...DEFAULT_SETTINGS, ...(st.settings ?? {}), ...patch };
    });
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `verse-profile-${p.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadHtml = (title: string, html: string) => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PathTheme>
      <div className="shell">
        <TopBar />

        <main style={{ display: "grid", gap: 20 }}>
          {/* Creator Identity Header */}
          <section className="card profile-hero">
            <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
              <div className="avatar-crest" style={{ borderColor: path.color, color: path.color }}>
                <GameIcon name={path.icon} size={32} glow />
                <span className="avatar-lvl">{lvl.level}</span>
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow">RAGIH CREATOR ACCOUNT · {p.ageBand}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                  <h1 className="h2" style={{ fontSize: 32, margin: 0 }}>
                    {p.nickname}
                  </h1>
                  <span className="tag amber">
                    <GameIcon name="fa-building-columns" /> {p.campus || "Select campus"}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                  <GameIcon name={path.icon} color={path.color} glow />{" "}
                  <b style={{ color: path.color }}>{path.name}</b> · {path.field} · Level {lvl.level} ({lvl.name})
                </div>
                {p.bio && <p style={{ margin: "6px 0 0", fontSize: 14, color: "#d6d3cc" }}>{p.bio}</p>}
              </div>
            </div>

            <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
              <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: path.color }}>
                <GameIcon name="fa-bolt" color="var(--amber)" /> {s.xp} XP
              </div>
              <div className="muted" style={{ fontSize: 12 }}>
                {lvl.next ? `${lvl.next.at - s.xp} XP to ${lvl.next.name}` : "Max prototype level"}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn ghost sm" onClick={() => { setTab("profile"); setEditing((v) => !v); }}>
                  <GameIcon name="fa-pen" /> {editing ? "Cancel" : "Edit profile"}
                </button>
                <Link href="/quiz" className="btn ghost sm">
                  <GameIcon name="fa-rotate" /> Retake quiz
                </Link>
              </div>
            </div>
          </section>

          {savedToast && (
            <div className="feedback ok">
              <GameIcon name="fa-check" /> Profile updated! Your campus XP is synced with the RAGIH Campus Challenge leaderboard.
            </div>
          )}

          {/* Account Tabs */}
          <nav className="account-tabs" aria-label="Account sections">
            <button type="button" className={`acct-tab ${tab === "profile" ? "on" : ""}`} onClick={() => setTab("profile")}>
              <GameIcon name="fa-user-astronaut" /> Profile &amp; Portfolio
            </button>
            <button type="button" className={`acct-tab ${tab === "account" ? "on" : ""}`} onClick={() => setTab("account")}>
              <GameIcon name="fa-sliders" /> Account &amp; Safety
            </button>
            <button type="button" className={`acct-tab ${tab === "memory" ? "on" : ""}`} onClick={() => setTab("memory")}>
              <GameIcon name="fa-brain" /> VERSE Memory ({s.memory.length})
            </button>
          </nav>

          {/* TAB 1: PROFILE & PORTFOLIO */}
          {tab === "profile" && (
            <>
              {editing && (
                <form className="card" onSubmit={saveProfile} style={{ display: "grid", gap: 14 }}>
                  <div className="eyebrow" style={{ color: "var(--amber)" }}>
                    EDIT CREATOR PROFILE
                  </div>
                  <div className="grid-2">
                    <label className="field">
                      <span>Display name / nickname</span>
                      <input className="input" style={{ fontSize: 15, padding: "11px 14px" }} value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} />
                    </label>
                    <label className="field">
                      <span>University / Campus (for Campus Challenge)</span>
                      <select className="input" style={{ fontSize: 15, padding: "11px 14px" }} value={campus} onChange={(e) => setCampus(e.target.value)}>
                        {CAMPUSES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="field">
                    <span>Short creator bio (what are you building?)</span>
                    <input
                      className="input"
                      style={{ fontSize: 15, padding: "11px 14px" }}
                      placeholder="e.g. Building campus tools and exploring cybersecurity"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      maxLength={140}
                    />
                  </label>
                  <div className="grid-2">
                    <label className="field">
                      <span>Current goal</span>
                      <select className="input" style={{ fontSize: 15, padding: "11px 14px" }} value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
                        <option value="curious">Exploring — curious</option>
                        <option value="career">Career transition / better job</option>
                        <option value="freelance">Freelance independently</option>
                        <option value="startup">Build my own startup</option>
                        <option value="school">Get ahead in school / uni</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Coding experience</span>
                      <select className="input" style={{ fontSize: 15, padding: "11px 14px" }} value={experience} onChange={(e) => setExperience(e.target.value as Experience)}>
                        <option value="none">Complete beginner</option>
                        <option value="copied">Copied some tutorials</option>
                        <option value="small">Built a few small things</option>
                        <option value="regular">Code regularly</option>
                      </select>
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="submit" className="btn path sm">
                      <GameIcon name="fa-check" /> Save profile
                    </button>
                    <button type="button" className="btn ghost sm" onClick={() => setEditing(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Tangible Proof of Growth (§17) */}
              <section className="stats">
                <div className="card stat">
                  <div className="eyebrow">PROJECTS BUILT</div>
                  <b>{s.projects.length}</b>
                </div>
                <div className="card stat">
                  <div className="eyebrow">CHALLENGES DONE</div>
                  <b>{completedTasksCount}</b>
                </div>
                <div className="card stat">
                  <div className="eyebrow">SKILLS DEMONSTRATED</div>
                  <b>{concepts.length}</b>
                </div>
                <div className="card stat">
                  <div className="eyebrow">DAYS WITH VERSE</div>
                  <b>{s.visitDays.length}</b>
                </div>
              </section>

              {/* Holographic Badges */}
              <section className="card">
                <div className="eyebrow" style={{ marginBottom: 12 }}>
                  HOLOGRAPHIC BADGES UNLOCKED ({s.badges.length} / {PLAYABLE_MISSIONS.length})
                </div>
                {s.badges.length ? (
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {s.badges.map((b) => (
                      <AnimatedBadge key={b} name={b} earned size="md" />
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0 }}>
                    Finish all 3 steps (PLAY <GameIcon name="fa-arrow-right" /> LEARN <GameIcon name="fa-arrow-right" />{" "}
                    CREATE) of any mission to unlock your first holographic badge.
                  </p>
                )}
              </section>

              {/* Track Mastery Progress */}
              <section className="card">
                <div className="eyebrow" style={{ marginBottom: 14 }}>
                  TRACK MASTERY
                </div>
                <div className="grid-2" style={{ gap: 12 }}>
                  {tracksList.map((tr) => {
                    const tm = TRACKS[tr];
                    const ms = PLAYABLE_MISSIONS.filter((m) => m.track === tr);
                    const totalSteps = ms.reduce((acc, m) => acc + m.tasks.length, 0);
                    const doneSteps = ms.reduce((acc, m) => acc + missionProgress(s, m.mission_id).done, 0);
                    const pct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
                    return (
                      <div key={tr} className="track-prog-row">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 14, fontWeight: 600 }}>
                            <GameIcon name={tm.icon} color={tm.color} /> {tm.short}
                          </span>
                          <span className="mono muted" style={{ fontSize: 12 }}>
                            {doneSteps}/{totalSteps} steps ({pct}%)
                          </span>
                        </div>
                        <div className="mini-bar" style={{ height: 7 }}>
                          <i style={{ width: `${pct}%`, background: tm.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Projects & Blueprints Built */}
              <section className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div className="eyebrow">PORTFOLIO · PROJECTS &amp; BLUEPRINTS</div>
                  <Link href="/projects" className="btn ghost sm">
                    Open Projects Hub <GameIcon name="fa-arrow-right" />
                  </Link>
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
                            <div style={{ display: "flex", gap: 6 }}>
                              <Link href={`/mission/${proj.missionId}`} className="btn ghost sm">
                                Revisit
                              </Link>
                              {proj.html && (
                                <button className="btn sm" onClick={() => downloadHtml(proj.title, proj.html!)}>
                                  HTML
                                </button>
                              )}
                            </div>
                          </div>
                          {proj.html ? (
                            <iframe className="project-frame" sandbox="allow-scripts" srcDoc={proj.html} title={proj.title} />
                          ) : (
                            <>
                              {proj.summary && (
                                <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, margin: "6px 0 0" }}>
                                  {proj.summary}
                                </p>
                              )}
                              {proj.specs && proj.specs.length > 0 && (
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
                  <p className="muted" style={{ margin: 0 }}>
                    Every mission unlocks a live project or engineering blueprint here when you finish its CREATE step.
                  </p>
                )}
              </section>
            </>
          )}

          {/* TAB 2: ACCOUNT, PREFERENCES & SAFETY (§26, §27) */}
          {tab === "account" && (
            <>
              <section className="card" style={{ display: "grid", gap: 16 }}>
                <div className="eyebrow">LEARNING PREFERENCES</div>
                <div className="toggle-grid">
                  <div className="toggle-card" style={{ cursor: "default" }}>
                    <b><GameIcon name="fa-headset" color="var(--violet)" /> Preferred Interaction Style</b>
                    <small>How VERSE leads your sessions</small>
                    <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                      {(["voice", "visual", "text"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`chip-btn ${settings.interactionStyle === m ? "on" : ""}`}
                          onClick={() => patchSettings({ interactionStyle: m })}
                        >
                          {m === "voice" ? "Voice-first" : m === "visual" ? "Visual-first" : "Text-first"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="toggle-card" style={{ cursor: "default" }}>
                    <b><GameIcon name="fa-stopwatch" color="var(--amber)" /> Daily Pace (No Guilt)</b>
                    <small>Healthy daily target — never punished for missing a day</small>
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      {([10, 15, 30] as const).map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          className={`chip-btn ${settings.dailyGoalMinutes === mins ? "on" : ""}`}
                          onClick={() => patchSettings({ dailyGoalMinutes: mins })}
                        >
                          {mins} min/day
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className="card" style={{ display: "grid", gap: 14 }}>
                <div className="eyebrow">PRIVACY, SAFETY &amp; GUARDIAN CONTROLS (§26–27)</div>
                <div className="toggle-grid">
                  <button
                    type="button"
                    className={`toggle-card ${settings.memoryEnabled ? "on" : ""}`}
                    onClick={() => patchSettings({ memoryEnabled: !settings.memoryEnabled })}
                  >
                    <b><GameIcon name="fa-brain" color="var(--sky)" /> VERSE Session Memory</b>
                    <small>{settings.memoryEnabled ? "ON — VERSE remembers your projects & goals across sessions" : "OFF — VERSE treats each session fresh"}</small>
                  </button>

                  <button
                    type="button"
                    className={`toggle-card ${settings.communityVisible ? "on" : ""}`}
                    onClick={() => patchSettings({ communityVisible: !settings.communityVisible })}
                  >
                    <b><GameIcon name="fa-users" color="var(--mint)" /> Community Showcase Visibility</b>
                    <small>{settings.communityVisible ? "ON — Your campus & shipped projects count on Campus Challenge" : "PRIVATE — Hidden from community boards"}</small>
                  </button>

                  <button
                    type="button"
                    className={`toggle-card ${settings.guardianSafeMode ? "on" : ""}`}
                    onClick={() => patchSettings({ guardianSafeMode: !settings.guardianSafeMode })}
                  >
                    <b><GameIcon name="fa-shield-halved" color="var(--amber)" /> Teen / Guardian Safety Mode</b>
                    <small>{settings.guardianSafeMode ? "ACTIVE — Strict age-appropriate filters & minimal data" : "Standard teen/adult safety protections active"}</small>
                  </button>
                </div>
              </section>

              <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div className="eyebrow">DATA &amp; PROTOTYPE TOOLS</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    Your data stays local in this browser. Export anytime or inspect validation metrics.
                  </div>
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button className="btn ghost sm" onClick={exportData}>
                    <GameIcon name="fa-download" /> Export JSON
                  </button>
                  <Link href="/insights" className="btn ghost sm">
                    <GameIcon name="fa-chart-column" /> Test Insights
                  </Link>
                  <button
                    className="btn ghost sm"
                    style={{ borderColor: "var(--rose)", color: "var(--rose)" }}
                    onClick={() => {
                      if (confirm("Reset your local VERSE profile and progress?")) {
                        resetState();
                        router.push("/");
                      }
                    }}
                  >
                    <GameIcon name="fa-trash" /> Reset Prototype
                  </button>
                </div>
              </section>
            </>
          )}

          {/* TAB 3: TRANSPARENT VERSE MEMORY & SILENT ACTIVITY */}
          {tab === "memory" && (
            <>
              <section className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div className="eyebrow">WHAT VERSE REMEMBERS ABOUT YOU (§18)</div>
                  {s.memory.length > 0 && (
                    <button className="btn ghost sm" onClick={() => updateState((st) => { st.memory = []; })}>
                      Clear all memory
                    </button>
                  )}
                </div>
                {s.memory.length ? (
                  <div style={{ display: "grid", gap: 8 }}>
                    {s.memory.map((m, i) => (
                      <div key={i} className="memory-row">
                        <div>
                          <span className="mono muted" style={{ fontSize: 11, marginRight: 8 }}>
                            {m.at.slice(0, 10)}
                          </span>
                          <span style={{ fontSize: 14 }}>{m.summary}</span>
                        </div>
                        <button
                          className="muted"
                          style={{ background: "none", border: 0, fontSize: 13 }}
                          onClick={() => updateState((st) => { st.memory = st.memory.filter((_, idx) => idx !== i); })}
                          title="Forget this note"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    Nothing stored yet. After a mission, CBT, or conversation, VERSE saves a short note here so next time feels continuous.
                  </p>
                )}
              </section>

              <section className="card">
                <div className="eyebrow" style={{ marginBottom: 12 }}>
                  RECENT SILENT ACTIVITY TIMELINE ({(s.activity ?? []).length})
                </div>
                {(s.activity ?? []).length ? (
                  <div style={{ display: "grid", gap: 6 }}>
                    {[...(s.activity ?? [])]
                      .slice(-15)
                      .reverse()
                      .map((a, i) => (
                        <div key={i} className="memory-row">
                          <span style={{ fontSize: 13 }}>
                            <span className="mono muted" style={{ fontSize: 11, marginRight: 8 }}>
                              {a.at.slice(0, 16).replace("T", " ")}
                            </span>
                            {a.detail}
                          </span>
                          <span className="tag">{a.kind.replace(/_/g, " ")}</span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    Play any mission step or CBT and your silent progress timeline appears here.
                  </p>
                )}
              </section>
            </>
          )}
        </main>

        <VerseCompanion quickPrompts={["Review my progress", "What skill should I build next?", "Quiz me on my weakest area"]} />
      </div>
    </PathTheme>
  );
}
