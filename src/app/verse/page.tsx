"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { VerseCompanion } from "@/components/VerseCompanion";
import { ProgressRing, Shelf } from "@/components/MissionBoard";
import { GameIcon } from "@/components/GameIcon";
import {
  PATH_TRACKS,
  PLAYABLE_MISSIONS,
  TRACKS,
  UPCOMING_MISSIONS,
  recommendedMissions,
  type TrackName,
} from "@/lib/missions";
import { discoveryForDay } from "@/lib/discoveries";
import { PATHS } from "@/lib/quiz";
import {
  dayIndexSinceStart,
  logActivity,
  missionProgress,
  recordVisit,
  useVerseState,
  weekDots,
} from "@/lib/store";
import { track } from "@/lib/events";

export default function VerseHubPage() {
  const router = useRouter();
  const [s] = useVerseState();
  const [ask, setAsk] = useState<{ nonce: number; text: string } | null>(null);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [heroImgOk, setHeroImgOk] = useState(true);
  const visitedRef = useRef(false);

  useEffect(() => {
    if (s === null) return;
    if (!s.profile) {
      router.replace("/quiz");
      return;
    }
    if (!visitedRef.current) {
      visitedRef.current = true;
      const { firstToday, dayIndex } = recordVisit();
      track("verse_opened", { dayIndex, completedCount: Object.keys(s.completed).length });
      if (firstToday && dayIndex >= 1) {
        track("return_visit", { dayIndex });
      }
    }
  }, [s, router]);

  const completedSet = useMemo(() => new Set(Object.keys(s?.completed ?? {})), [s?.completed]);

  const ranked = useMemo(() => {
    if (!s?.profile) return PLAYABLE_MISSIONS;
    return recommendedMissions(s.profile.path, s.profile.ageBand, completedSet);
  }, [s?.profile, completedSet]);

  // Continue the in-progress mission first, otherwise the top recommendation
  const active = useMemo(() => {
    if (!s) return null;
    const inProg = ranked.find((m) => {
      const p = missionProgress(s, m.mission_id);
      return p.done > 0 && !p.complete;
    });
    return inProg ?? ranked.find((m) => !completedSet.has(m.mission_id)) ?? null;
  }, [s, ranked, completedSet]);

  useEffect(() => setHeroImgOk(true), [active?.mission_id]);

  if (!s || !s.profile) return null;

  const profile = s.profile;
  const path = PATHS[profile.path];
  const preferredTracks = PATH_TRACKS[profile.path];
  const activeProg = active ? missionProgress(s, active.mission_id) : null;
  const activeTrack = active ? TRACKS[active.track] : null;
  const dayIdx = dayIndexSinceStart(s);
  const discovery = discoveryForDay(dayIdx);
  const dots = weekDots(s);
  const completedCount = completedSet.size;

  const inProgress = ranked.filter((m) => {
    const p = missionProgress(s, m.mission_id);
    return p.done > 0 && !p.complete;
  });
  const forYou = ranked.filter((m) => preferredTracks.includes(m.track));
  const recommendedIds = new Set(forYou.filter((m) => !completedSet.has(m.mission_id)).slice(0, 2).map((m) => m.mission_id));

  // Track shelves: your path's tracks first, then the rest
  const allTracks = Array.from(new Set(PLAYABLE_MISSIONS.map((m) => m.track))) as TrackName[];
  const trackOrder = [...preferredTracks.filter((t) => allTracks.includes(t)), ...allTracks.filter((t) => !preferredTracks.includes(t))];

  const askVerse = (text: string) => setAsk({ nonce: Date.now(), text });

  return (
    <PathTheme>
      <div className="shell">
        <TopBar />

        <div className="hub">
          <main className="hub-main">
            {/* Cinematic hero with mission cover */}
            {active && activeTrack ? (
              <section className="board-hero" style={{ ["--accent" as string]: activeTrack.color } as React.CSSProperties}>
                {heroImgOk && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="board-hero-img" src={`/covers/${active.mission_id}.jpg`} alt="" onError={() => setHeroImgOk(false)} />
                )}
                <div className="board-hero-shade" />
                <div className="board-hero-content">
                  <div className="code" style={{ color: activeTrack.color }}>
                    {activeProg && activeProg.done > 0 ? "CONTINUE WHERE YOU STOPPED" : `RECOMMENDED FOR ${path.name.toUpperCase()}`} ·{" "}
                    <GameIcon name={activeTrack.icon} glow /> {active.track.toUpperCase()}
                  </div>
                  <h1>{active.title}</h1>
                  <p>{active.verse_intro_hook}</p>
                  <div className="hero-meta">
                    <span className={`diff diff-${active.difficulty}`}>{active.difficulty}</span>
                    <span className="tag"><GameIcon name="fa-stopwatch" /> {active.estimated_minutes} min</span>
                    <span className="tag"><GameIcon name="fa-bolt" color="var(--amber)" /> +{active.xp_reward} XP</span>
                    <span className="tag mint"><GameIcon name="fa-trophy" color="var(--amber)" /> {active.badge_unlocked}</span>
                  </div>
                  <div className="hero-cta">
                    <Link href={`/mission/${active.mission_id}`} className="btn path">
                      {activeProg && activeProg.done > 0 ? `Continue · step ${activeProg.done + 1} of 3` : "Start mission"}
                    </Link>
                    {activeProg && <ProgressRing done={activeProg.done} total={activeProg.total || 3} color={activeTrack.color} size={44} />}
                  </div>
                </div>
              </section>
            ) : (
              <section className="mission-hero">
                <div className="code">ALL {PLAYABLE_MISSIONS.length} PLAYABLE MISSIONS COMPLETE</div>
                <h1 className="h2" style={{ marginTop: 10 }}>
                  You cleared every mission, {profile.nickname}!
                </h1>
                <p style={{ maxWidth: "52ch", color: "#d6d3cc", lineHeight: 1.5 }}>
                  {s.badges.length} badges · {s.projects.length} projects. Talk to VERSE to design your own capstone.
                </p>
                <div style={{ display: "flex", gap: 12, marginTop: 20, flexWrap: "wrap" }}>
                  <button className="btn path" onClick={() => askVerse("I finished all missions! Help me plan a real project.")}>
                    Plan my next project with VERSE <GameIcon name="fa-arrow-right" />
                  </button>
                  <Link href="/me" className="btn ghost">
                    View badges &amp; projects
                  </Link>
                </div>
              </section>
            )}

            {/* Stat strip */}
            <div className="stat-strip">
              <div>
                <b>{s.xp}</b>
                <span>XP</span>
              </div>
              <div>
                <b>
                  {completedCount}/{PLAYABLE_MISSIONS.length}
                </b>
                <span>Missions</span>
              </div>
              <div>
                <b>{s.badges.length}</b>
                <span>Badges</span>
              </div>
              <div>
                <b>{s.visitDays.length}</b>
                <span>Days with VERSE</span>
              </div>
              <div className="week mini-week" aria-label="Last 7 days">
                {dots.map((d) => (
                  <div key={d.key}>
                    <i className={`${d.on ? "on" : ""} ${d.today ? "today" : ""}`} />
                    <span>{d.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mission board shelves */}
            <Shelf
              title="Continue"
              icon="fa-play"
              iconColor="var(--amber)"
              subtitle="Pick up exactly where you paused"
              missions={inProgress}
              state={s}
            />
            <Shelf
              title={`For ${path.name}`}
              icon={path.icon}
              iconColor={path.color}
              subtitle={`Tracks matched to your quiz result · ${path.field}`}
              missions={forYou}
              state={s}
              recommendedIds={recommendedIds}
            />

            {/* Daily Discovery */}
            <section className="card discovery discovery-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="eyebrow" style={{ color: "var(--sky)" }}>
                  TODAY’S DISCOVERY
                </div>
                <h2 className="h2" style={{ fontSize: 20, marginTop: 6 }}>
                  {discovery.title}
                </h2>
                <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, margin: "6px 0 0" }}>
                  {discoveryOpen ? discovery.body : discovery.teaser}
                </p>
                {discoveryOpen && (
                  <div className="hint" style={{ marginTop: 10 }}>
                    <span className="eyebrow" style={{ color: "var(--amber)", marginRight: 6 }}>
                      MINI CHALLENGE
                    </span>
                    {discovery.challenge}
                  </div>
                )}
              </div>
              <div style={{ flex: "none" }}>
                {!discoveryOpen ? (
                  <button
                    className="btn ghost sm"
                    onClick={() => {
                      setDiscoveryOpen(true);
                      logActivity({ kind: "discovery_opened", detail: `Read Today's Discovery: "${discovery.title}"` });
                      track("discovery_opened", { id: discovery.id });
                    }}
                  >
                    Reveal
                  </button>
                ) : (
                  <button
                    className="btn sm"
                    onClick={() => askVerse(`Let's try today's discovery challenge: "${discovery.challenge}" — walk me through it.`)}
                  >
                    Try with VERSE <GameIcon name="fa-arrow-right" />
                  </button>
                )}
              </div>
            </section>

            {trackOrder.map((t) => (
              <Shelf
                key={t}
                title={t}
                icon={TRACKS[t].icon}
                iconColor={TRACKS[t].color}
                missions={ranked.filter((m) => m.track === t)}
                state={s}
                recommendedIds={recommendedIds}
              />
            ))}

            <Shelf
              title="Coming soon"
              icon="fa-rocket"
              iconColor="var(--violet)"
              subtitle="New missions landing in the next drop"
              missions={UPCOMING_MISSIONS}
              state={s}
              upcoming
            />
          </main>

          <VerseCompanion
            greet
            ask={ask}
            todayChallenge={
              active
                ? {
                    label: `${active.title} (${active.track}${activeProg && activeProg.done > 0 ? `, step ${activeProg.done + 1}/3` : ""})`,
                    href: `/mission/${active.mission_id}`,
                  }
                : null
            }
            quickPrompts={[
              "Show me a visual diagram of load balancing",
              "Show me visually how phishing URLs work",
              "Let's plan today's challenge",
              "How am I doing today?",
            ]}
          />
        </div>
      </div>
    </PathTheme>
  );
}
