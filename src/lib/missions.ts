import missionsData from "@/data/missions.json";
import tasksData from "@/data/tasks.json";
import type { AgeBand, LoopPhase, PathId } from "./types";

export type TrackName =
  | "Software Engineering"
  | "Web Development"
  | "Design & Creative Technology"
  | "Cybersecurity"
  | "Artificial Intelligence"
  | "Data & Algorithms"
  | "Systems Architecture"
  | "Systems Engineering";

export interface CatalogMission {
  mission_id: string;
  title: string;
  track: TrackName;
  age_groups: ("child" | "teen" | "adult")[];
  difficulty: "beginner" | "intermediate" | "advanced";
  estimated_minutes: number;
  xp_reward: number;
  core_concepts: string[];
  verse_intro_hook: string;
  story_context: string;
  task_ids: string[];
  project_unlock_id: string;
  badge_unlocked: string;
}

export interface CatalogTask {
  task_id: string;
  mission_id: string;
  step_number: number;
  loop_phase: LoopPhase;
  interaction_type: string;
  prompt: string;
  expected_input_type?: string;
  options?: string[];
  correct_answer?: string | string[] | Record<string, string>;
  starter_code?: string;
  validation_rule?: string;
  verse_voice_hint: string;
  success_feedback: string;
  xp: number;
}

export interface TrackMeta {
  name: TrackName;
  short: string;
  emoji: string;
  icon: string;
  color: string;
}

export const TRACKS: Record<TrackName, TrackMeta> = {
  "Software Engineering": { name: "Software Engineering", short: "Software Eng", emoji: "🤖", icon: "fa-robot", color: "#ff9f43" },
  "Web Development": { name: "Web Development", short: "Web Dev", emoji: "🌐", icon: "fa-globe", color: "#5fc8ff" },
  "Design & Creative Technology": { name: "Design & Creative Technology", short: "Design & UI", emoji: "🎨", icon: "fa-palette", color: "#ff5fa2" },
  Cybersecurity: { name: "Cybersecurity", short: "Cybersecurity", emoji: "🛡️", icon: "fa-shield-halved", color: "#2ee6a6" },
  "Artificial Intelligence": { name: "Artificial Intelligence", short: "AI & ML", emoji: "🧠", icon: "fa-brain", color: "#a78bfa" },
  "Data & Algorithms": { name: "Data & Algorithms", short: "Data & Algos", emoji: "🗺️", icon: "fa-route", color: "#7c8cff" },
  "Systems Architecture": { name: "Systems Architecture", short: "Systems Arch", emoji: "🏗️", icon: "fa-cubes", color: "#f97316" },
  "Systems Engineering": { name: "Systems Engineering", short: "Systems Eng", emoji: "⚙️", icon: "fa-gears", color: "#eab308" },
};

/** Maps each quiz path to its prioritized tracks in order. */
export const PATH_TRACKS: Record<PathId, TrackName[]> = {
  builder: ["Software Engineering", "Web Development", "Systems Architecture", "Systems Engineering"],
  creative: ["Design & Creative Technology", "Web Development", "Software Engineering"],
  guardian: ["Cybersecurity", "Systems Architecture", "Systems Engineering"],
  pattern: ["Artificial Intelligence", "Data & Algorithms", "Systems Engineering"],
};

export const ALL_TASKS: CatalogTask[] = tasksData.tasks as CatalogTask[];

const TASKS_BY_MISSION = new Map<string, CatalogTask[]>();
for (const t of ALL_TASKS) {
  const arr = TASKS_BY_MISSION.get(t.mission_id) ?? [];
  arr.push(t);
  TASKS_BY_MISSION.set(t.mission_id, arr);
}
TASKS_BY_MISSION.forEach((arr) => arr.sort((a, b) => a.step_number - b.step_number));

export interface PlayableMission extends CatalogMission {
  tasks: CatalogTask[];
  playable: boolean;
}

export const ALL_MISSIONS: PlayableMission[] = (missionsData.missions as CatalogMission[]).map((m) => {
  const tasks = TASKS_BY_MISSION.get(m.mission_id) ?? [];
  return { ...m, tasks, playable: tasks.length > 0 };
});

export const PLAYABLE_MISSIONS: PlayableMission[] = ALL_MISSIONS.filter((m) => m.playable);
export const UPCOMING_MISSIONS: PlayableMission[] = ALL_MISSIONS.filter((m) => !m.playable);

export function missionById(id: string): PlayableMission | undefined {
  return ALL_MISSIONS.find((m) => m.mission_id === id);
}

export function ageGroupFor(band: AgeBand): "teen" | "adult" {
  return band === "13-17" ? "teen" : "adult";
}

const DIFF_RANK = { beginner: 0, intermediate: 1, advanced: 2 };

/**
 * Ranks playable missions for a learner:
 * 1. Matches their quiz path's primary tracks
 * 2. Matches their age group (teens get beginner/intermediate first, capable teens can still explore any)
 * 3. Easier / foundational missions come before advanced ones
 */
export function recommendedMissions(path: PathId, ageBand: AgeBand, completedIds: Set<string>): PlayableMission[] {
  const preferred = PATH_TRACKS[path];
  const ageGroup = ageGroupFor(ageBand);
  return [...PLAYABLE_MISSIONS].sort((a, b) => {
    const aDone = completedIds.has(a.mission_id) ? 1 : 0;
    const bDone = completedIds.has(b.mission_id) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aTrackIdx = preferred.indexOf(a.track);
    const bTrackIdx = preferred.indexOf(b.track);
    const aMatch = aTrackIdx >= 0 ? aTrackIdx : 99;
    const bMatch = bTrackIdx >= 0 ? bTrackIdx : 99;
    if (aMatch !== bMatch) return aMatch - bMatch;

    const aAge = a.age_groups.includes(ageGroup) ? 0 : 1;
    const bAge = b.age_groups.includes(ageGroup) ? 0 : 1;
    if (aAge !== bAge) return aAge - bAge;

    return DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty];
  });
}

export function firstMissionForPath(path: PathId, ageBand: AgeBand): PlayableMission {
  return recommendedMissions(path, ageBand, new Set())[0] ?? PLAYABLE_MISSIONS[0];
}
