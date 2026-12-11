"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RagihLogoMark, type LogoMood } from "./RagihLogo";
import { GameIcon } from "./GameIcon";

const SPLASH_KEY = "verse.splash.v3.seen";

interface Slide {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  mood: LogoMood;
  accent: string;
  highlights: { icon: string; label: string; color: string }[];
}

const SLIDES: Slide[] = [
  {
    id: "discover",
    eyebrow: "01 · MEET VERSE BY RAGIH",
    title: "Your voice-first AI tech companion",
    body: "Forget six-hour lectures you abandon on day three. VERSE figures out how you think in 60 seconds and guides you through hands-on 5-minute missions.",
    mood: "happy",
    accent: "#ffb547",
    highlights: [
      { icon: "fa-compass", label: "60-sec Path Quiz", color: "#ffb547" },
      { icon: "fa-brain", label: "Remembers Your Progress", color: "#5fc8ff" },
      { icon: "fa-wand-magic-sparkles", label: "Live Visual Explanations", color: "#8b5cff" },
    ],
  },
  {
    id: "loop",
    eyebrow: "02 · PLAY · LEARN · CREATE",
    title: "Simulate real systems, ship real builds",
    body: "Every mission runs a 3-step loop: break a live simulator in PLAY, lock in the mental model in LEARN, and ship a real portfolio project in CREATE.",
    mood: "hype",
    accent: "#ff5fa2",
    highlights: [
      { icon: "fa-gamepad", label: "PLAY · Live Simulators", color: "#2ee6a6" },
      { icon: "fa-lightbulb", label: "LEARN · Core Concepts", color: "#ffb547" },
      { icon: "fa-rocket", label: "CREATE · Ship & Earn Badges", color: "#ff5fa2" },
    ],
  },
  {
    id: "voice",
    eyebrow: "03 · VOICE NOTES, LIVE VOICE & CBT",
    title: "Send voice notes, talk live, test your edge",
    body: "Drop a quick WhatsApp-style voice note to VERSE, jump into realtime voice, or challenge yourself in a 10-question CBT Arena to climb your Campus Leaderboard.",
    mood: "wink",
    accent: "#5fc8ff",
    highlights: [
      { icon: "fa-microphone-lines", label: "WhatsApp-Style Voice Notes", color: "#2ee6a6" },
      { icon: "fa-clipboard-check", label: "10-Question CBT Arena", color: "#5fc8ff" },
      { icon: "fa-trophy", label: "RAGIH Campus Challenge", color: "#ffb547" },
    ],
  },
];

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === "1") {
        setVisible(false);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore
    }
    setFading(true);
    setTimeout(() => setVisible(false), 340);
  }, []);

  const next = useCallback(() => {
    if (index < SLIDES.length - 1) {
      setIndex((i) => i + 1);
    } else {
      dismiss();
    }
  }, [index, dismiss]);

  const prev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, next, prev, dismiss]);

  if (!visible) return null;

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <div
      className={`splash-screen ${fading ? "is-fading" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to VERSE by RAGIH"
      style={{ ["--slide-accent" as string]: slide.accent } as React.CSSProperties}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        touchStartX.current = null;
        if (dx < -45) next();
        else if (dx > 45) prev();
      }}
    >
      <div className="splash-ambient" aria-hidden="true" />

      <div className="splash-card">
        {/* Top bar: brand + skip */}
        <div className="splash-top">
          <span className="splash-brand-mini">
            VERSE <small>by RAGIH</small>
          </span>
          <button type="button" className="splash-skip" onClick={dismiss}>
            Skip
          </button>
        </div>

        {/* RAGIH Orb Character Stage */}
        <div className="splash-orb-wrap">
          <span className="splash-ring splash-ring-1" aria-hidden="true" />
          <span className="splash-ring splash-ring-2" aria-hidden="true" />
          <RagihLogoMark size={168} moodOverride={slide.mood} triggerCount={index} />
        </div>

        {/* Slide Copy */}
        <div key={slide.id} className="splash-copy">
          <div className="splash-eyebrow" style={{ color: slide.accent }}>
            {slide.eyebrow}
          </div>
          <h1 className="splash-title">{slide.title}</h1>
          <p className="splash-tagline">{slide.body}</p>

          <div className="splash-highlights">
            {slide.highlights.map((h) => (
              <div key={h.label} className="splash-chip">
                <GameIcon name={h.icon} color={h.color} />
                <span>{h.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Dots + Navigation Controls */}
        <div className="splash-footer">
          <div className="splash-dots" role="tablist" aria-label="Onboarding slides">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Slide ${i + 1}: ${s.title}`}
                className={`splash-dot ${i === index ? "active" : ""}`}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>

          <div className="splash-actions">
            {index > 0 ? (
              <button type="button" className="btn ghost sm" onClick={prev}>
                <GameIcon name="fa-arrow-left" /> Back
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn path" onClick={next}>
              {isLast ? (
                <>
                  Enter VERSE <GameIcon name="fa-rocket" />
                </>
              ) : (
                <>
                  Next <GameIcon name="fa-arrow-right" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
