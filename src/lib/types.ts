// Core domain types for VERSE v2 (PLAY -> LEARN -> CREATE mission engine).

export type PathId = "builder" | "creative" | "guardian" | "pattern";
export type AgeBand = "13-17" | "18-24" | "25+";
export type Goal = "curious" | "career" | "freelance" | "startup" | "school";
export type Experience = "none" | "copied" | "small" | "regular";
export type LoopPhase = "PLAY" | "LEARN" | "CREATE";

export interface LearnerProfile {
  learnerId: string;
  nickname: string;
  ageBand: AgeBand;
  path: PathId;
  pathScores: Record<PathId, number>;
  goal: Goal;
  experience: Experience;
  campus?: string;
  bio?: string;
  createdAt: string; // ISO
}

export interface AccountSettings {
  interactionStyle: "voice" | "visual" | "text";
  memoryEnabled: boolean;
  communityVisible: boolean;
  dailyGoalMinutes: 10 | 15 | 30;
  guardianSafeMode: boolean;
}

export interface MissionCompletion {
  at: string; // ISO
  attempts: number;
  usedHints: number;
  badge?: string;
}

export interface TaskCompletion {
  at: string;
  xp: number;
}

export interface MemoryNote {
  at: string;
  summary: string;
}

export interface ChatMessage {
  role: "user" | "verse";
  text: string;
  at: string;
  via?: "voice" | "text";
}

export interface Project {
  id: string;
  missionId: string;
  title: string;
  track?: string;
  badge?: string;
  kind?: "html" | "blueprint";
  html?: string;
  summary?: string;
  specs?: string[];
  at: string;
}

export interface ActivityEntry {
  at: string; // ISO
  kind: "task_passed" | "task_failed" | "hint_used" | "mission_completed" | "discovery_opened";
  missionId?: string;
  taskId?: string;
  phase?: LoopPhase;
  detail: string;
}

export interface ProgressSnapshot {
  today: string; // YYYY-MM-DD
  xp: number;
  level: number;
  levelName: string;
  daysActive: number;
  badges: string[];
  projects: { id: string; title: string; track?: string }[];
  completedMissions: { id: string; title: string; track: string; at: string }[];
  inProgressMissions: { id: string; title: string; track: string; done: number; total: number; nextPhase: LoopPhase }[];
  todayHighlights: string[];
  struggles: string[];
  recentActivity: { at: string; kind: ActivityEntry["kind"]; detail: string }[];
}

export interface VerseState {
  version: 2;
  profile: LearnerProfile | null;
  settings?: AccountSettings;
  xp: number;
  visitDays: string[]; // YYYY-MM-DD local
  completedTasks: Record<string, TaskCompletion>;
  completed: Record<string, MissionCompletion>;
  badges: string[];
  attempts: Record<string, number>;
  hintsUsed: Record<string, number>;
  drafts: Record<string, string>;
  memory: MemoryNote[];
  activity: ActivityEntry[];
  chat: ChatMessage[];
  projects: Project[];
  joinedChallenges?: string[];
  applaudedProjects?: string[];
  ambassadorApplied?: boolean;
  devUnlockAll?: boolean;
}

/** Context about the active mission & current PLAY/LEARN/CREATE task, sent to VERSE. */
export interface MissionContext {
  missionId: string;
  title: string;
  track: string;
  concept: string;
  objective: string;
  taskId?: string;
  stepNumber?: number;
  loopPhase?: LoopPhase;
  taskPrompt?: string;
  voiceHint?: string;
  code?: string;
  lastResults?: { label: string; pass: boolean }[];
  lastError?: string | null;
}
