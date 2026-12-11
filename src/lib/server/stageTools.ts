import "server-only";
import { PRESET_TOPIC_IDS } from "@/lib/visuals";

const PRESENT_VISUAL_PARAMS = {
  type: "object",
  properties: {
    topic_id: {
      type: "string",
      enum: PRESET_TOPIC_IDS,
      description:
        "Use a built-in interactive visual deck when the concept matches one of these IDs. Omit to generate a custom visual deck for any other topic.",
    },
    title: { type: "string", description: "Short title for a custom visual presentation." },
    subtitle: { type: "string", description: "One-line subtitle for a custom presentation." },
    layout: {
      type: "string",
      enum: ["flow", "layers", "compare"],
      description: "Diagram layout for a custom deck: 'flow' (left-to-right pipeline), 'layers' (stacked architecture), or 'compare' (grid).",
    },
    nodes: {
      type: "array",
      description: "3 to 5 visual nodes for a custom deck.",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          sub: { type: "string" },
          emoji: { type: "string" },
          tone: { type: "string", enum: ["default", "accent", "mint", "rose", "amber", "sky"] },
        },
        required: ["id", "label"],
      },
    },
    steps: {
      type: "array",
      description: "2 to 4 walkthrough steps highlighting nodes in order.",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          caption: { type: "string" },
          highlight_ids: { type: "array", items: { type: "string" } },
          callout: { type: "string" },
        },
        required: ["title", "caption", "highlight_ids"],
      },
    },
  },
};

const HIGHLIGHT_STEP_PARAMS = {
  type: "object",
  properties: {
    step_index: { type: "integer", description: "0-based step index to highlight on the active visual presentation." },
    callout: { type: "string", description: "Optional short pointer callout (max 8 words) to display on the diagram." },
  },
  required: ["step_index"],
};

const CLOSE_VISUAL_PARAMS = {
  type: "object",
  properties: {},
};

/** Tool format for OpenAI Realtime API (`session.tools`). */
export const STAGE_TOOLS_REALTIME = [
  {
    type: "function",
    name: "present_visual",
    description:
      "Opens an interactive visual presentation diagram on the learner's screen so you can explain a concept visually. Use whenever explaining a system, concept, or when the learner asks to see something visually.",
    parameters: PRESENT_VISUAL_PARAMS,
  },
  {
    type: "function",
    name: "highlight_step",
    description:
      "Moves the glowing visual highlight on the active presentation to a specific step (0-based index) while you explain that step.",
    parameters: HIGHLIGHT_STEP_PARAMS,
  },
  {
    type: "function",
    name: "close_visual",
    description: "Closes the visual presentation stage when the explanation is finished.",
    parameters: CLOSE_VISUAL_PARAMS,
  },
  {
    type: "function",
    name: "launch_cbt",
    description:
      "Opens the dedicated 10-question Computer-Based Test (CBT) page with Multiple Choice and True/False questions. ALWAYS call this when the learner asks you to test or quiz them — never type quiz questions in chat.",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description: "The topic or concept to test them on (e.g. 'Horizontal Scaling & Caching', 'Phishing & URL Security', or the current mission title).",
        },
        mission_id: {
          type: "string",
          description: "Optional active mission ID (e.g. 'MSN-SYS-001') if testing them on a specific mission.",
        },
      },
      required: ["topic"],
    },
  },
];

/** Tool format for OpenAI Chat Completions API (`tools`). */
export const STAGE_TOOLS_CHAT = STAGE_TOOLS_REALTIME.map((t) => ({
  type: "function" as const,
  function: {
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  },
}));
