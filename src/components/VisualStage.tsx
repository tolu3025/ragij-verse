"use client";

import { useEffect } from "react";
import { GameIcon } from "./GameIcon";
import { RiveMoodCompanion } from "./RiveMoodCompanion";
import type { OrbState } from "./VerseOrb";
import type { VisualDeck } from "@/lib/visuals";

const EMOJI_TO_FA: Record<string, string> = {
  "🔒": "fa-lock",
  "🎭": "fa-mask",
  "🚨": "fa-triangle-exclamation",
  "📄": "fa-file-code",
  "🔥": "fa-fire",
  "⚖️": "fa-scale-balanced",
  "🖥️": "fa-server",
  "⚡": "fa-bolt",
  "🗄️": "fa-database",
  "📱": "fa-mobile-screen",
  "📡": "fa-tower-broadcast",
  "🔑": "fa-key",
  "🏦": "fa-vault",
  "💾": "fa-hard-drive",
  "📤": "fa-paper-plane",
  "🔀": "fa-code-merge",
  "📬": "fa-envelopes-bulk",
  "👷": "fa-helmet-safety",
  "🛟": "fa-life-ring",
  "📍": "fa-location-dot",
  "🔋": "fa-battery-quarter",
  "🛡️": "fa-shield-halved",
  "🛣️": "fa-road",
  "🚦": "fa-traffic-light",
  "🏍️": "fa-motorcycle",
  "🏷️": "fa-tags",
  "🧠": "fa-brain",
  "🌙": "fa-moon",
  "✨": "fa-wand-magic-sparkles",
  "🌳": "fa-sitemap",
  "📦": "fa-box-open",
  "👁️": "fa-eye",
  "▶️": "fa-play",
  "📐": "fa-border-all",
  "🔤": "fa-font",
};

function iconForNode(emoji?: string) {
  if (!emoji) return "fa-cube";
  if (emoji.startsWith("fa-")) return emoji;
  return EMOJI_TO_FA[emoji] ?? "fa-cube";
}

interface Props {
  deck: VisualDeck;
  stepIndex: number;
  liveCallout?: string | null;
  speaking?: boolean;
  companionState?: OrbState;
  audioLevel?: number;
  speechText?: string;
  voiceLive?: boolean;
  autoPlay?: boolean;
  onToggleAutoPlay?: () => void;
  onStepChange: (nextIndex: number) => void;
  onExplainStep: (stepIndex: number) => void;
  onClose: () => void;
}

function renderCodeInline(text: string) {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>
  );
}

/**
 * One-screen interactive Visual Presentation Stage directed live by VERSE.
 * Highlighted nodes pulse and glow in sync with VERSE's voice or chat narration.
 */
export function VisualStage({
  deck,
  stepIndex,
  liveCallout,
  speaking,
  companionState = "idle",
  audioLevel = 0,
  speechText = "",
  voiceLive,
  autoPlay,
  onToggleAutoPlay,
  onStepChange,
  onExplainStep,
  onClose,
}: Props) {
  const safeIndex = Math.max(0, Math.min(deck.steps.length - 1, stepIndex));
  const step = deck.steps[safeIndex];
  const highlighted = new Set(step?.highlightIds ?? []);
  const callout = liveCallout || step?.callout;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && safeIndex < deck.steps.length - 1) onStepChange(safeIndex + 1);
      if (e.key === "ArrowLeft" && safeIndex > 0) onStepChange(safeIndex - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [safeIndex, deck.steps.length, onStepChange, onClose]);

  return (
    <div
      className="vstage-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={deck.title}
      style={{ ["--vaccent" as string]: deck.accent } as React.CSSProperties}
    >
      <div className="vstage-card">
        {/* Top bar */}
        <div className="vstage-head">
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow" style={{ color: deck.accent, display: "flex", alignItems: "center", gap: 8 }}>
              <span><GameIcon name="fa-display" glow /> VERSE LIVE VISUAL</span>
              {speaking && <span className="vstage-live-pill"><GameIcon name="fa-volume-high" /> VERSE EXPLAINING</span>}
            </div>
            <h2 className="vstage-title">{deck.title}</h2>
            <p className="vstage-sub">{deck.subtitle}</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flex: "none" }}>
            {voiceLive && onToggleAutoPlay && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={onToggleAutoPlay}
                title="When ON, VERSE flows smoothly from step to step automatically (interrupt anytime)"
              >
                <GameIcon name={autoPlay ? "fa-play" : "fa-pause"} color={autoPlay ? "var(--mint)" : "var(--amber)"} />{" "}
                {autoPlay ? "Auto-flow ON" : "Auto-flow PAUSED"}
              </button>
            )}
            <button type="button" className="icon-close" onClick={onClose} aria-label="Close visual presentation" title="Close (Esc)">
              ✕
            </button>
          </div>
        </div>

        {/* Step selector pills */}
        <div className="vstage-steps">
          {deck.steps.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              className={`vstage-step-pill ${idx === safeIndex ? "active" : idx < safeIndex ? "seen" : ""}`}
              onClick={() => onStepChange(idx)}
            >
              <span className="mono">{idx + 1}</span>
              <span>{st.title.replace(/^\d+\.\s*/, "")}</span>
            </button>
          ))}
        </div>

        {/* Animated visual canvas + flowing gaming companion HUD */}
        <div className="vstage-canvas">
          <div className="vstage-top-strip">
            <div className="vstage-mini-companion">
              <RiveMoodCompanion
                state={speaking ? "speaking" : companionState}
                level={audioLevel}
                speechText={speechText}
                height={96}
                label={speaking ? "Explaining live" : "VERSE"}
              />
            </div>
            {callout && (
              <div className="vstage-callout" key={`${safeIndex}-${callout}`}>
                <GameIcon name="fa-sparkles" color="var(--amber)" />
                <span>{callout}</span>
              </div>
            )}
          </div>

          <div className={`vstage-nodes layout-${deck.layout}`}>
            {deck.nodes.map((node, i) => {
              const isHot = highlighted.has(node.id);
              const isDim = highlighted.size > 0 && !isHot;
              const nextNode = deck.nodes[i + 1];
              const edgeActive = nextNode && (highlighted.has(node.id) || highlighted.has(nextNode.id));
              return (
                <div key={node.id} className="vstage-node-wrap">
                  <div className={`vstage-node tone-${node.tone ?? "default"} ${isHot ? "is-hot" : ""} ${isDim ? "is-dim" : ""}`}>
                    <div className="vstage-node-emoji">
                      <GameIcon name={iconForNode(node.emoji)} glow={isHot} />
                    </div>
                    <div className="vstage-node-label">{node.label}</div>
                    {node.sub && <div className="vstage-node-sub">{node.sub}</div>}
                    {isHot && <span className="vstage-pointer">● FOCUS</span>}
                  </div>
                  {deck.layout === "flow" && i < deck.nodes.length - 1 && (
                    <div className={`vstage-arrow ${edgeActive ? "active" : ""}`} aria-hidden>
                      <span className="vstage-arrow-line">
                        {edgeActive && <i className="vstage-packet" />}
                      </span>
                      <span className="vstage-arrow-tip"><GameIcon name="fa-caret-right" /></span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {step?.metrics && step.metrics.length > 0 && (
            <div className="vstage-metrics">
              {step.metrics.map((m) => (
                <div key={m.label} className={`vstage-metric tone-${m.tone ?? "ok"}`}>
                  <span>{m.label}</span>
                  <b>{m.value}</b>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Narration caption + controls */}
        {step && (
          <div className="vstage-footer">
            <div className="vstage-caption">
              <b>{step.title}</b>
              <p>{renderCodeInline(step.caption)}</p>
            </div>
            <div className="vstage-controls">
              <button
                type="button"
                className="btn ghost sm"
                disabled={safeIndex === 0}
                onClick={() => onStepChange(safeIndex - 1)}
              >
                <GameIcon name="fa-arrow-left" /> Prev
              </button>
              <button type="button" className="btn ghost sm" onClick={() => onExplainStep(safeIndex)}>
                <GameIcon name="fa-microphone" color="var(--violet)" /> Explain this step
              </button>
              {safeIndex < deck.steps.length - 1 ? (
                <button type="button" className="btn path sm" onClick={() => onStepChange(safeIndex + 1)}>
                  Next <GameIcon name="fa-arrow-right" />
                </button>
              ) : (
                <button type="button" className="btn path sm" onClick={onClose}>
                  Got it ✓
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
