"use client";

import { useEffect, useState } from "react";
import { PLAYABLE_MISSIONS, missionById } from "./missions";
import type { ActivityEntry, ChatMessage, MemoryNote, ProgressSnapshot, Project, VerseState } from "./types";

/**
 * Prototype persistence: stored in localStorage on the learner's device.
 * Migrates cleanly from v1 state if a tester already took the quiz.
 */

const KEY = "verse.v2";
const LEGACY_KEY = "verse.v1";

export const DEFAULT_SETTINGS = {
  interactionStyle: "voice" as const,
  memoryEnabled: true,
  communityVisible: true,
  dailyGoalMinutes: 15 as const,
  guardianSafeMode: false,
};

export const emptyState = (): VerseState => ({
  version: 2,
  profile: null,
  settings: { ...DEFAULT_SETTINGS },
  xp: 0,
  visitDays: [],
  completedTasks: {},
  completed: {},
  badges: [],
  attempts: {},
  hintsUsed: {},
  drafts: {},
  memory: [],
  activity: [],
  chat: [],
  projects: [],
  joinedChallenges: [],
  applaudedProjects: [],
  ambassadorApplied: false,
});

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dayDiff(a: string, b: string): number {
  const pa = new Date(a + "T00:00:00");
  const pb = new Date(b + "T00:00:00");
  return Math.round((pb.getTime() - pa.getTime()) / 86400000);
}

export function loadState(): VerseState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...emptyState(), ...JSON.parse(raw) };
    // Preserve learner profile + visitDays + memory from v1 if present
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      return {
        ...emptyState(),
        profile: old.profile ?? null,
        visitDays: Array.isArray(old.visitDays) ? old.visitDays : [],
        memory: Array.isArray(old.memory) ? old.memory : [],
      };
    }
    return emptyState();
  } catch {
    return emptyState();
  }
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSupabaseSync(s: VerseState) {
  if (typeof window === "undefined" || !s.profile?.learnerId) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    fetch("/api/verse/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ state: s }),
    }).catch(() => {});
  }, 1200);
}

function saveState(s: VerseState) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent("verse:state"));
  scheduleSupabaseSync(s);
}

export function updateState(fn: (s: VerseState) => VerseState | void) {
  const cur = loadState();
  const next = fn(cur) ?? cur;
  saveState(next);
  return next;
}

export function resetState() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(LEGACY_KEY);
  window.dispatchEvent(new CustomEvent("verse:state"));
}

export function useVerseState(): [VerseState | null, typeof updateState] {
  const [state, setState] = useState<VerseState | null>(null);
  useEffect(() => {
    const sync = () => setState(loadState());
    sync();
    window.addEventListener("verse:state", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("verse:state", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return [state, updateState];
}

// ---------- Progression ----------

export const LEVELS = [
  { at: 0, name: "Spark" },
  { at: 200, name: "Tinkerer" },
  { at: 500, name: "Maker" },
  { at: 900, name: "Builder" },
  { at: 1400, name: "Architect" },
  { at: 2000, name: "Creator" },
];

export function levelFor(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.at) idx = i;
  });
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const pct = next ? (xp - cur.at) / (next.at - cur.at) : 1;
  return { level: idx + 1, name: cur.name, next, pct };
}

/** "Days with VERSE" — counts showing up, never punishes missing a day (§19). */
export function weekDots(s: VerseState, now = new Date()) {
  const days: { key: string; label: string; on: boolean; today: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    days.push({
      key: k,
      label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      on: s.visitDays.includes(k),
      today: i === 0,
    });
  }
  return days;
}

export function dayIndexSinceStart(s: VerseState) {
  if (!s.profile) return 0;
  return Math.max(0, dayDiff(todayKey(new Date(s.profile.createdAt)), todayKey()));
}

/** How many of a mission's 3 PLAY->LEARN->CREATE tasks are completed. */
export function missionProgress(s: VerseState, missionId: string) {
  const m = missionById(missionId);
  if (!m || !m.tasks.length) return { done: 0, total: 0, complete: false };
  const done = m.tasks.filter((t) => !!s.completedTasks[t.task_id]).length;
  return { done, total: m.tasks.length, complete: done === m.tasks.length || !!s.completed[missionId] };
}

// ---------- Mutations ----------

export function recordVisit(): { firstToday: boolean; dayIndex: number } {
  let firstToday = false;
  const s = updateState((st) => {
    const k = todayKey();
    if (!st.visitDays.includes(k)) {
      st.visitDays = [...st.visitDays, k];
      firstToday = true;
    }
  });
  return { firstToday, dayIndex: dayIndexSinceStart(s) };
}

export function logActivity(entry: Omit<ActivityEntry, "at">) {
  updateState((st) => {
    const list = Array.isArray(st.activity) ? st.activity : [];
    st.activity = [...list, { ...entry, at: new Date().toISOString() }].slice(-40);
  });
}

/**
 * Compact real-time snapshot of everything the learner has done silently
 * (partial mission steps, today's wins, hints/retries, badges, projects)
 * so VERSE stays fully aware even if the learner never opened chat all day.
 */
export function buildProgressSnapshot(s: VerseState): ProgressSnapshot {
  const today = todayKey();
  const lvl = levelFor(s.xp);
  const activity = Array.isArray(s.activity) ? s.activity : [];

  const completedMissions = Object.entries(s.completed)
    .map(([id, c]) => {
      const m = missionById(id);
      return m ? { id, title: m.title, track: m.track, at: c.at } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  const inProgressMissions = PLAYABLE_MISSIONS.map((m) => {
    const done = m.tasks.filter((t) => !!s.completedTasks[t.task_id]).length;
    if (done === 0 || done === m.tasks.length || s.completed[m.mission_id]) return null;
    const next = m.tasks.find((t) => !s.completedTasks[t.task_id]) ?? m.tasks[0];
    return {
      id: m.mission_id,
      title: m.title,
      track: m.track,
      done,
      total: m.tasks.length,
      nextPhase: next.loop_phase,
    };
  }).filter((x): x is NonNullable<typeof x> => !!x);

  const todayEvents = activity.filter((a) => todayKey(new Date(a.at)) === today);
  const todayHighlights = Array.from(
    new Set(
      todayEvents
        .filter((a) => a.kind === "task_passed" || a.kind === "mission_completed" || a.kind === "discovery_opened")
        .map((a) => a.detail)
    )
  ).slice(-8);

  const struggles = Array.from(
    new Set(
      activity
        .filter((a) => a.kind === "task_failed" || a.kind === "hint_used")
        .slice(-10)
        .map((a) => a.detail)
    )
  ).slice(-5);

  return {
    today,
    xp: s.xp,
    level: lvl.level,
    levelName: lvl.name,
    daysActive: s.visitDays.length,
    badges: s.badges,
    projects: s.projects.map((p) => ({ id: p.id, title: p.title, track: p.track })),
    completedMissions,
    inProgressMissions,
    todayHighlights,
    struggles,
    recentActivity: activity.slice(-8).map((a) => ({ at: a.at, kind: a.kind, detail: a.detail })),
  };
}

export function completeTask(missionId: string, taskId: string, taskXp: number, projectArtifact?: Omit<Project, "at">) {
  let missionJustFinished = false;
  let earnedXp = 0;

  updateState((st) => {
    const m = missionById(missionId);
    const task = m?.tasks.find((t) => t.task_id === taskId);
    const list = Array.isArray(st.activity) ? st.activity : [];

    if (!st.completedTasks[taskId]) {
      st.completedTasks[taskId] = { at: new Date().toISOString(), xp: taskXp };
      st.xp += taskXp;
      earnedXp = taskXp;
      if (m && task) {
        list.push({
          at: new Date().toISOString(),
          kind: "task_passed",
          missionId,
          taskId,
          phase: task.loop_phase,
          detail: `Passed ${task.loop_phase} (Step ${task.step_number}/3) in "${m.title}" (+${taskXp} XP)`,
        });
      }
    }

    if (m && m.tasks.length > 0 && m.tasks.every((t) => !!st.completedTasks[t.task_id])) {
      if (!st.completed[missionId]) {
        missionJustFinished = true;
        st.completed[missionId] = {
          at: new Date().toISOString(),
          attempts: st.attempts[missionId] ?? 1,
          usedHints: st.hintsUsed[missionId] ?? 0,
          badge: m.badge_unlocked,
        };
        if (m.badge_unlocked && !st.badges.includes(m.badge_unlocked)) {
          st.badges = [...st.badges, m.badge_unlocked];
        }
        list.push({
          at: new Date().toISOString(),
          kind: "mission_completed",
          missionId,
          detail: `Completed "${m.title}" (${m.track}) and unlocked badge "${m.badge_unlocked}"`,
        });
      }
      if (projectArtifact) {
        st.projects = [
          ...st.projects.filter((p) => p.missionId !== missionId),
          { ...projectArtifact, at: new Date().toISOString() },
        ];
      }
    }

    st.activity = list.slice(-40);
  });

  return { missionJustFinished, earnedXp };
}

export function pushChat(msg: Omit<ChatMessage, "at">) {
  updateState((s) => {
    s.chat = [...s.chat, { ...msg, at: new Date().toISOString() }].slice(-60);
  });
}

export function addMemory(summary: string) {
  const note: MemoryNote = { at: new Date().toISOString(), summary };
  updateState((s) => {
    s.memory = [...s.memory, note].slice(-8);
  });
}

export function addProject(p: Project) {
  updateState((s) => {
    s.projects = [...s.projects.filter((x) => x.missionId !== p.missionId), p];
  });
}
