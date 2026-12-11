"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

export type LogoMood = "happy" | "wink" | "hype";

/**
 * RAGIH VERSE brand mark derived from the glossy glowing Mood Interaction orb.
 * Animates playfully (spring bounce, golden shockwave ring, expressive eye wink/hype smile)
 * whenever the user touches, taps, or hovers the logo.
 */
export function RagihLogoMark({
  size = 30,
  className = "",
  interactive = true,
  triggerCount = 0,
  moodOverride,
}: {
  size?: number;
  className?: string;
  interactive?: boolean;
  triggerCount?: number;
  moodOverride?: LogoMood;
}) {
  const uid = useId().replace(/:/g, "");
  const [animating, setAnimating] = useState(false);
  const [tapMood, setTapMood] = useState<LogoMood | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countRef = useRef(0);

  const playBounce = useCallback(() => {
    countRef.current += 1;
    const nextMood: LogoMood = countRef.current % 2 === 1 ? "wink" : "hype";
    setTapMood(nextMood);
    setAnimating(false);
    requestAnimationFrame(() => setAnimating(true));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setAnimating(false);
      setTapMood(null);
    }, 680);
  }, []);

  const mood: LogoMood = tapMood ?? moodOverride ?? "happy";

  useEffect(() => {
    if (triggerCount > 0) playBounce();
  }, [triggerCount, playBounce]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <span
      className={`ragih-mark-wrap ${animating ? "is-popping" : ""} ${className}`}
      style={{ width: size, height: size }}
      onPointerDown={interactive ? playBounce : undefined}
      onMouseEnter={interactive ? playBounce : undefined}
      aria-hidden="true"
    >
      <span className="ragih-mark-ripple" />
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className="ragih-mark"
      >
        <defs>
          <radialGradient id={`${uid}-core`} cx="58%" cy="28%" r="72%">
            <stop offset="0%" stopColor={mood === "hype" ? "#FFE4FA" : "#FFF7A8"} />
            <stop offset="35%" stopColor={mood === "hype" ? "#FF80D5" : "#FFD23F"} />
            <stop offset="72%" stopColor={mood === "hype" ? "#FF4D8D" : "#FF8A00"} />
            <stop offset="100%" stopColor={mood === "hype" ? "#9B3DFF" : "#FF5A00"} />
          </radialGradient>
          <radialGradient id={`${uid}-rim`} cx="50%" cy="50%" r="50%">
            <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="88%" stopColor="#FFF4C2" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
          </radialGradient>
          <linearGradient id={`${uid}-spec`} x1="36" y1="8" x2="54" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ambient aura */}
        <circle cx="32" cy="32" r="30" fill={mood === "hype" ? "#FF5FA2" : "#FFB547"} fillOpacity="0.18" />

        {/* Glossy outer glass bubble */}
        <circle cx="32" cy="32" r="28" fill={`url(#${uid}-rim)`} stroke="rgba(255,248,220,0.68)" strokeWidth="1.5" />

        {/* Warm luminous 3D orb core */}
        <circle cx="32" cy="32" r="22.5" fill={`url(#${uid}-core)`} />

        {/* Upper-right glass specular highlight */}
        <path
          d="M36 12.5C43 13.8 48.8 18.8 50.8 25.5"
          stroke={`url(#${uid}-spec)`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Expressive eyes (blink/wink on touch) */}
        <circle cx="26.5" cy="29" r="4.3" fill="#FFFFFF" />
        <circle cx="27.2" cy="28.6" r="2.4" fill="#14121C" />
        <circle cx="28" cy="27.6" r="0.8" fill="#FFFFFF" />

        {mood === "wink" ? (
          <path
            d="M34 29.2C35.4 26.8 39.6 26.8 41 29.2"
            stroke="#14121C"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : (
          <>
            <circle cx="37.5" cy="29" r="4.3" fill="#FFFFFF" />
            <circle cx="38.2" cy="28.6" r="2.4" fill="#14121C" />
            <circle cx="39" cy="27.6" r="0.8" fill="#FFFFFF" />
          </>
        )}

        {/* Mouth: friendly smile vs excited open laugh */}
        {mood === "hype" ? (
          <path
            d="M27.8 34.4C27.8 39.2 36.2 39.2 36.2 34.4Z"
            fill="#14121C"
            stroke="#14121C"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M29.4 35.2C30.2 37.3 33.8 37.3 34.6 35.2"
            stroke="#14121C"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        )}
      </svg>
    </span>
  );
}
