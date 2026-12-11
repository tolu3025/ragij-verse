"use client";

import { ChoiceTask } from "./ChoiceTask";
import { MatchingTask } from "./MatchingTask";
import { CodeTask } from "./CodeTask";
import { SystemsSimulator } from "./SystemsSimulators";
import { DomainSandbox } from "./DomainSandboxes";
import type { TaskStageProps } from "./types";

const SYSTEMS_SIM_IDS = new Set([
  "TSK-SYS-001-A",
  "TSK-SYS-001-C",
  "TSK-SYS-002-C",
  "TSK-SYS-003-C",
  "TSK-ENG-001-C",
  "TSK-ENG-002-B",
  "TSK-ENG-002-C",
]);

const DOMAIN_SANDBOX_IDS = new Set([
  "TSK-DES-001-B",
  "TSK-DES-001-C",
  "TSK-SEC-001-C",
  "TSK-AI-001-A",
  "TSK-AI-001-C",
  "TSK-DAT-001-C",
]);

const CODE_IDS = new Set([
  "TSK-SWE-001-B",
  "TSK-SWE-001-C",
  "TSK-SWE-002-B",
  "TSK-SWE-002-C",
  "TSK-WEB-001-B",
  "TSK-WEB-001-C",
]);

/**
 * Dispatches any CatalogTask from tasks.json to its dedicated interactive
 * simulator, sandbox, code editor, matching board, or diagnostic choice widget.
 */
export function TaskRenderer(props: TaskStageProps) {
  const { task } = props;

  if (SYSTEMS_SIM_IDS.has(task.task_id)) return <SystemsSimulator {...props} />;
  if (DOMAIN_SANDBOX_IDS.has(task.task_id)) return <DomainSandbox {...props} />;
  if (CODE_IDS.has(task.task_id)) return <CodeTask {...props} />;
  if (task.interaction_type === "matching" || task.interaction_type === "tag_matcher" || task.expected_input_type === "matching") {
    return <MatchingTask {...props} />;
  }
  return <ChoiceTask {...props} />;
}
