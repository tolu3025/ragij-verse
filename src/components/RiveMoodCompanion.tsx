"use client";

import { useEffect, useRef, useState } from "react";
import { Alignment, Fit, Layout, useRive, useStateMachineInput } from "@rive-app/react-canvas";
import type { OrbState } from "./VerseOrb";

export type MoodTrigger = "Happy" | "Sad" | "Angry" | "Crazy";

const STATE_TO_MOOD: Record<OrbState, MoodTrigger> = {
  idle: "Happy",
  listening: "Happy",
  thinking: "Sad",
  speaking: "Happy",
  offline: "Angry",
};

const MOOD_GLOW: Record<MoodTrigger, string> = {
  Happy: "#ffb547",
  Sad: "#7c8cff",
  Angry: "#ff5f7e",
  Crazy: "#ff5fa2",
};

interface Props {
  state?: OrbState;
  /** Realtime voice amplitude 0..1 driving subtle scale pulse. */
  level?: number;
  /** Kept for compatibility with VerseCompanion callers. */
  speechText?: string;
  /** Circular orb mode (e.g. hero / avatar) vs wide conversation stage banner. */
  variant?: "orb" | "stage";
  size?: number;
  height?: number;
  label?: string;
  showMoodPills?: boolean;
  moodOverride?: MoodTrigger;
}

/**
 * Live Rive animated VERSE companion powered by public/rive/mood-interaction.riv
 * (CC BY 4.0 by ardraawork).
 */
export function RiveMoodCompanion({
  state = "idle",
  level = 0,
  speechText = "",
  variant = "stage",
  size = 180,
  height = 136,
  label,
  showMoodPills = false,
  moodOverride,
}: Props) {
  const [manualMood, setManualMood] = useState<MoodTrigger | null>(null);
  const lastFiredRef = useRef<MoodTrigger | null>(null);

  const { rive, RiveComponent } = useRive({
    src: "/rive/mood-interaction.riv",
    artboard: "Artboard",
    stateMachines: "State Machine 1",
    autoplay: true,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
  });

  const happyInput = useStateMachineInput(rive, "State Machine 1", "Happy");
  const sadInput = useStateMachineInput(rive, "State Machine 1", "Sad");
  const angryInput = useStateMachineInput(rive, "State Machine 1", "Angry");
  const crazyInput = useStateMachineInput(rive, "State Machine 1", "Crazy");

  // Clear manual override when VERSE transitions into active speaking/thinking
  useEffect(() => {
    if (state === "speaking" || state === "thinking") {
      setManualMood(null);
    }
  }, [state]);

  const activeMood: MoodTrigger = moodOverride ?? manualMood ?? STATE_TO_MOOD[state];

  useEffect(() => {
    const map: Record<MoodTrigger, typeof happyInput> = {
      Happy: happyInput,
      Sad: sadInput,
      Angry: angryInput,
      Crazy: crazyInput,
    };
    const trigger = map[activeMood];
    if (trigger && lastFiredRef.current !== activeMood) {
      trigger.fire();
      lastFiredRef.current = activeMood;
    }
  }, [activeMood, happyInput, sadInput, angryInput, crazyInput]);

  const pulseScale = 1 + (state === "speaking" ? Math.min(level, 1) * 0.09 : 0);
  const glow = MOOD_GLOW[activeMood];

  if (variant === "orb") {
    return (
      <div
        className={`rive-orb-frame state-${state}`}
        style={{
          width: size,
          height: size,
          transform: `scale(${pulseScale})`,
          boxShadow: `0 0 46px ${glow}55, inset 0 0 18px rgba(255,255,255,0.22)`,
          borderColor: `${glow}88`,
        }}
        aria-label={`VERSE companion (${activeMood})`}
      >
        <div className="rive-orb-crop">
          <RiveComponent />
        </div>
      </div>
    );
  }

  const orbDim = Math.max(78, Math.min(114, height - 18));

  return (
    <div
      className={`rive-stage-banner state-${state}`}
      style={{
        height,
        background: `radial-gradient(280px 140px at 50% 50%, ${glow}2b, #0c0c18 68%, #07070d 100%)`,
      }}
    >
      <div
        className="rive-orb-frame"
        style={{
          width: orbDim,
          height: orbDim,
          transform: `scale(${pulseScale})`,
          boxShadow: `0 0 36px ${glow}66, inset 0 0 14px rgba(255,255,255,0.2)`,
          borderColor: `${glow}99`,
        }}
      >
        <div className="rive-orb-crop">
          <RiveComponent />
        </div>
      </div>

      {label && (
        <span className="game-stage-hud">
          <i className={`status-dot ${state === "speaking" || state === "listening" ? "live" : ""}`} />
          {label}
        </span>
      )}

      {showMoodPills && (
        <div className="rive-mood-pills" aria-label="Companion mood">
          {(
            [
              ["Happy", "Happy"],
              ["Sad", "Chill"],
              ["Crazy", "Hype"],
              ["Angry", "Fierce"],
            ] as [MoodTrigger, string][]
          ).map(([trig, caption]) => (
            <button
              key={trig}
              type="button"
              className={`mood-pill ${activeMood === trig ? "on" : ""}`}
              onClick={() => {
                setManualMood(trig);
                lastFiredRef.current = null;
              }}
            >
              {caption}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
