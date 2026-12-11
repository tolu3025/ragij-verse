import type { LearnerProfile, MemoryNote, MissionContext, ProgressSnapshot } from "../types";

/** Shape of the context the client sends to VERSE endpoints. */
export interface VerseRequestContext {
  profile: LearnerProfile | null;
  memory?: MemoryNote[];
  completed?: string[];
  progress?: ProgressSnapshot | null;
  mission?: MissionContext | null;
}

export function readContext(body: unknown): VerseRequestContext {
  const b = (body ?? {}) as Record<string, unknown>;
  return {
    profile: (b.profile as LearnerProfile) ?? null,
    memory: Array.isArray(b.memory) ? (b.memory as MemoryNote[]).slice(-5) : [],
    completed: Array.isArray(b.completed) ? (b.completed as string[]).slice(0, 20) : [],
    progress: (b.progress as ProgressSnapshot) ?? null,
    mission: (b.mission as MissionContext) ?? null,
  };
}
