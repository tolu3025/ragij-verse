import type { CatalogTask, PlayableMission } from "@/lib/missions";
import type { Project } from "@/lib/types";

export interface CheckSummary {
  results: { label: string; pass: boolean }[];
  error: string | null;
  logs: string[];
}

export interface TaskStageProps {
  mission: PlayableMission;
  task: CatalogTask;
  completed: boolean;
  onComplete: (artifact?: Omit<Project, "at">) => void;
  /** Keeps VERSE (chat & realtime voice) aware of what the learner has in front of them. */
  onSnapshot: (workspace: string, check?: CheckSummary) => void;
  /** Register a check callback so VERSE's realtime voice `run_checks` tool can validate the active task. */
  registerChecker: (fn: () => Promise<CheckSummary>) => void;
}

export function renderBackticks(text: string) {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>
  );
}
