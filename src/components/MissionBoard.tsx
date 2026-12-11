"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { GameIcon } from "./GameIcon";
import { AnimatedBadge } from "./AnimatedBadge";
import { TRACKS, type PlayableMission } from "@/lib/missions";
import { missionProgress } from "@/lib/store";
import type { VerseState } from "@/lib/types";

/* ---------- Progress ring (0..3 steps) ---------- */
export function ProgressRing({ done, total, color, size = 46 }: { done: number; total: number; color: string; size?: number }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  const complete = total > 0 && done >= total;
  return (
    <div className="ring" style={{ width: size, height: size }} aria-label={`${done} of ${total} steps done`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.14)" strokeWidth={stroke} fill="rgba(7,7,13,.65)" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={complete ? "var(--mint)" : color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <span className="ring-label">{complete ? <GameIcon name="fa-check" color="var(--mint)" /> : `${done}/${total}`}</span>
    </div>
  );
}

/* ---------- Cover with graceful fallback ---------- */
function Cover({ mission }: { mission: PlayableMission }) {
  const [failed, setFailed] = useState(false);
  const tm = TRACKS[mission.track];
  return (
    <div
      className="card-cover"
      style={{
        background: `radial-gradient(120% 90% at 80% 10%, ${tm.color}55, transparent 60%), radial-gradient(90% 80% at 0% 100%, #8b5cff40, transparent 60%), #0b0b16`,
      }}
    >
      {!failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/covers/${mission.mission_id}.jpg`} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="cover-emoji" style={{ color: tm.color }}>
          <GameIcon name={tm.icon} glow />
        </span>
      )}
      <div className="cover-fade" />
    </div>
  );
}

/* ---------- Single mission card ---------- */
export function MissionCard({
  mission,
  state,
  recommended,
  upcoming,
}: {
  mission: PlayableMission;
  state: VerseState;
  recommended?: boolean;
  upcoming?: boolean;
}) {
  const tm = TRACKS[mission.track];
  const prog = missionProgress(state, mission.mission_id);
  const earned = state.badges.includes(mission.badge_unlocked);
  const status = upcoming ? "soon" : prog.complete ? "done" : prog.done > 0 ? "progress" : "new";

  const body = (
    <>
      <Cover mission={mission} />

      <div className="card-top">
        <span className="track-chip" style={{ borderColor: `${tm.color}88`, color: tm.color }}>
          <GameIcon name={tm.icon} glow /> {tm.short}
        </span>
        {!upcoming && <ProgressRing done={prog.done} total={prog.total || 3} color={tm.color} />}
        {upcoming && <span className="soon-chip"><GameIcon name="fa-lock" /> Coming soon</span>}
      </div>

      {recommended && status === "new" && <span className="rec-ribbon">Recommended</span>}
      {status === "progress" && <span className="rec-ribbon amber">Continue</span>}

      <div className="card-info">
        <h3>{mission.title}</h3>
        <div className="card-meta">
          <span className={`diff diff-${mission.difficulty}`}>{mission.difficulty}</span>
          <span><GameIcon name="fa-stopwatch" /> {mission.estimated_minutes}m</span>
          <span><GameIcon name="fa-bolt" color="var(--amber)" /> +{mission.xp_reward} XP</span>
        </div>
        <AnimatedBadge name={mission.badge_unlocked} earned={earned} size="sm" />
      </div>
    </>
  );

  if (upcoming) {
    return <div className={`mcard ${status}`} style={{ ["--accent" as string]: tm.color } as React.CSSProperties}>{body}</div>;
  }
  return (
    <Link
      href={`/mission/${mission.mission_id}`}
      className={`mcard ${status}`}
      style={{ ["--accent" as string]: tm.color } as React.CSSProperties}
    >
      {body}
    </Link>
  );
}

/* ---------- Horizontal shelf ---------- */
export function Shelf({
  title,
  subtitle,
  icon,
  iconColor,
  missions,
  state,
  recommendedIds,
  upcoming,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  iconColor?: string;
  missions: PlayableMission[];
  state: VerseState;
  recommendedIds?: Set<string>;
  upcoming?: boolean;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  if (!missions.length) return null;
  const scroll = (dir: number) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.85), behavior: "smooth" });
  };
  return (
    <section className="shelf">
      <div className="shelf-head">
        <div>
          <h2>
            {icon && <GameIcon name={icon} color={iconColor} badge size={32} />}
            <span>{title}</span>
          </h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {missions.length > 2 && (
          <div className="shelf-arrows">
            <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left">
              <GameIcon name="fa-chevron-left" />
            </button>
            <button type="button" onClick={() => scroll(1)} aria-label="Scroll right">
              <GameIcon name="fa-chevron-right" />
            </button>
          </div>
        )}
      </div>
      <div className="shelf-row" ref={rowRef}>
        {missions.map((m) => (
          <MissionCard
            key={m.mission_id}
            mission={m}
            state={state}
            recommended={recommendedIds?.has(m.mission_id)}
            upcoming={upcoming}
          />
        ))}
      </div>
    </section>
  );
}
