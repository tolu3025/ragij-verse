"use client";

import { RagihLogoMark } from "./RagihLogo";
import { RiveMoodCompanion } from "./RiveMoodCompanion";

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "offline";

/**
 * VERSE Companion Orb:
 *  - Large displays (>= 96px, e.g. Landing hero): renders the live Rive Mood Interaction `.riv` orb.
 *  - Compact displays (< 96px, e.g. floating dock pill & quiz): renders the lightweight RAGIH glossy orb mark
 *    derived from the same Rive design with state-reactive glow and audio pulse.
 */
export function VerseOrb({ state = "idle", level = 0, size = 64 }: { state?: OrbState; level?: number; size?: number }) {
  if (size >= 96) {
    return (
      <div className="orb-wrap" style={{ width: size, height: size }} aria-label={`VERSE is ${state}`}>
        <div className="orb-ring" />
        <RiveMoodCompanion variant="orb" state={state} level={level} size={size} />
      </div>
    );
  }

  const scale = 1 + Math.min(level, 1) * 0.16;
  return (
    <div className={`orb-wrap ragih-orb-mini state-${state}`} style={{ width: size, height: size }} aria-label={`VERSE is ${state}`}>
      <div style={{ transform: `scale(${scale})`, transition: "transform .08s linear", display: "grid", placeItems: "center" }}>
        <RagihLogoMark size={size} />
      </div>
    </div>
  );
}
