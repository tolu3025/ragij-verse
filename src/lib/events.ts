"use client";

import { loadState } from "./store";

/**
 * Behavioural events for the prototype test (proposal §31).
 * Retention and funnel numbers are computed from these on /insights.
 */
export type VerseEvent =
  | "quiz_started"
  | "quiz_completed"
  | "quiz_blocked_under13"
  | "verse_opened"
  | "return_visit"
  | "discovery_opened"
  | "mission_started"
  | "mission_run"
  | "mission_hint"
  | "mission_completed"
  | "chat_message"
  | "voice_session_started"
  | "voice_session_ended"
  | "voice_turn"
  | "project_saved";

export function track(type: VerseEvent, props: Record<string, unknown> = {}) {
  try {
    const s = loadState();
    const body = JSON.stringify({
      learnerId: s.profile?.learnerId ?? "anonymous",
      path: s.profile?.path,
      ageBand: s.profile?.ageBand,
      type,
      props,
      at: new Date().toISOString(),
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/events", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    }
  } catch {
    /* analytics must never break the experience */
  }
}
