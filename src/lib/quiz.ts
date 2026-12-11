import type { AgeBand, Experience, Goal, PathId } from "./types";

/**
 * The VERSE mini quiz. Replaces the full RAGIH assessment for the prototype.
 * Scenario questions add weight to one or more paths; the last questions
 * capture goal and experience so VERSE can pitch missions at the right level.
 */

export interface PathInfo {
  id: PathId;
  name: string;
  field: string;
  emoji: string;
  icon: string;
  color: string;
  tagline: string;
  /** What VERSE says when revealing the result. */
  reveal: string;
}

export const PATHS: Record<PathId, PathInfo> = {
  builder: {
    id: "builder",
    name: "The Builder",
    field: "Software & Web Engineering",
    emoji: "🛠️",
    icon: "fa-hammer",
    color: "#ff9f43",
    tagline: "You want to see it work. Then make it work better.",
    reveal:
      "Interesting. You don't just want to understand things — you want to make them run. Let's see what you can get working in five minutes.",
  },
  creative: {
    id: "creative",
    name: "The Creative Technologist",
    field: "Design, UI/UX & Creative Tech",
    emoji: "🎨",
    icon: "fa-wand-magic-sparkles",
    color: "#ff5fa2",
    tagline: "You solve problems people can actually see.",
    reveal:
      "Interesting. Your answers say you like solving problems, but you also want people to see and feel the result. Let's test that.",
  },
  guardian: {
    id: "guardian",
    name: "The Guardian",
    field: "Cybersecurity",
    emoji: "🛡️",
    icon: "fa-shield-halved",
    color: "#2ee6a6",
    tagline: "You notice what everyone else misses — especially the cracks.",
    reveal:
      "Interesting. You keep asking how things could break. That's exactly how security people think. Let's find out if you can spot a weak lock.",
  },
  pattern: {
    id: "pattern",
    name: "The Pattern Seeker",
    field: "Data & Artificial Intelligence",
    emoji: "🔭",
    icon: "fa-chart-line",
    color: "#7c8cff",
    tagline: "Where others see noise, you see a story.",
    reveal:
      "Interesting. You look for the pattern underneath everything. That's how data scientists and AI builders think. Let's put that to work.",
  },
};

export interface QuizOption {
  label: string;
  weights?: Partial<Record<PathId, number>>;
  value?: string;
}

export interface QuizQuestion {
  id: string;
  kind: "age" | "scenario" | "goal" | "experience";
  prompt: string;
  /** VERSE's little aside shown under the question. */
  aside?: string;
  options: QuizOption[];
}

export const QUIZ: QuizQuestion[] = [
  {
    id: "age",
    kind: "age",
    prompt: "First things first — how old are you?",
    aside: "This decides how I talk to you and which missions I unlock.",
    options: [
      { label: "Under 13", value: "under13" },
      { label: "13 – 17", value: "13-17" },
      { label: "18 – 24", value: "18-24" },
      { label: "25 or older", value: "25+" },
    ],
  },
  {
    id: "saturday",
    kind: "scenario",
    prompt: "It's Saturday. Three free hours, a laptop, good Wi-Fi. You…",
    options: [
      { label: "Try to make a small game or tool, just to see if it works", weights: { builder: 3 } },
      { label: "Redesign something that looks ugly — a flyer, an app screen, your room", weights: { creative: 3 } },
      { label: "Figure out how a site works behind the scenes… and how it could break", weights: { guardian: 3 } },
      { label: "Fall down a rabbit hole of stats — football, prices, trends", weights: { pattern: 3 } },
    ],
  },
  {
    id: "group",
    kind: "scenario",
    prompt: "A group project is falling apart. You're the one who…",
    options: [
      { label: "Just starts building the thing so there's something to show", weights: { builder: 2, creative: 1 } },
      { label: "Makes the slides look so good nobody notices the gaps", weights: { creative: 3 } },
      { label: "Spots the risk nobody else saw coming", weights: { guardian: 2, pattern: 1 } },
      { label: "Pulls the facts together and finds what actually matters", weights: { pattern: 3 } },
    ],
  },
  {
    id: "broken",
    kind: "scenario",
    prompt: "Your phone app keeps crashing. Honestly, your first thought is…",
    options: [
      { label: "\"I bet I could build a better one.\"", weights: { builder: 3 } },
      { label: "\"Whoever designed this never used it.\"", weights: { creative: 2, builder: 1 } },
      { label: "\"Is someone getting my data through this?\"", weights: { guardian: 3 } },
      { label: "\"I wonder how many people this happens to.\"", weights: { pattern: 2, guardian: 1 } },
    ],
  },
  {
    id: "trophy",
    kind: "scenario",
    prompt: "Pick the one you'd be proudest to have built:",
    options: [
      { label: "A delivery app thousands of people use daily", weights: { builder: 3 } },
      { label: "A brand and app so beautiful people screenshot it", weights: { creative: 3 } },
      { label: "A login system no one has ever cracked", weights: { guardian: 3 } },
      { label: "A model that predicts food prices before they rise", weights: { pattern: 3 } },
    ],
  },
  {
    id: "power",
    kind: "scenario",
    prompt: "Choose a (slightly nerdy) superpower:",
    options: [
      { label: "Turn any idea into a working thing overnight", weights: { builder: 2, creative: 1 } },
      { label: "Make anything instantly easy and pleasant to use", weights: { creative: 3 } },
      { label: "See every hidden door and lock in a system", weights: { guardian: 3 } },
      { label: "Predict what happens next from the numbers", weights: { pattern: 3 } },
    ],
  },
  {
    id: "goal",
    kind: "goal",
    prompt: "What do you actually want from tech right now?",
    aside: "No wrong answer. It just changes the kind of projects I'll push you toward.",
    options: [
      { label: "I'm curious — show me what's out there", value: "curious" },
      { label: "A new career or a better job", value: "career" },
      { label: "Freelance and earn on my own terms", value: "freelance" },
      { label: "Build my own startup idea", value: "startup" },
      { label: "Get ahead in school / uni", value: "school" },
    ],
  },
  {
    id: "experience",
    kind: "experience",
    prompt: "Last one. Have you ever written code?",
    options: [
      { label: "Never. Not even once.", value: "none" },
      { label: "I've copied some from YouTube", value: "copied" },
      { label: "I've built a few small things", value: "small" },
      { label: "I code regularly", value: "regular" },
    ],
  },
];

export interface QuizOutcome {
  blocked?: "under13";
  ageBand?: AgeBand;
  goal: Goal;
  experience: Experience;
  path: PathId;
  scores: Record<PathId, number>;
}

/** answers[i] = index of chosen option for QUIZ[i]. */
export function scoreQuiz(answers: number[]): QuizOutcome {
  const scores: Record<PathId, number> = { builder: 0, creative: 0, guardian: 0, pattern: 0 };
  let ageValue = "18-24";
  let goal: Goal = "curious";
  let experience: Experience = "none";

  QUIZ.forEach((q, i) => {
    const opt = q.options[answers[i]];
    if (!opt) return;
    if (q.kind === "age") ageValue = opt.value!;
    if (q.kind === "goal") goal = opt.value as Goal;
    if (q.kind === "experience") experience = opt.value as Experience;
    if (opt.weights) {
      for (const [k, v] of Object.entries(opt.weights)) scores[k as PathId] += v ?? 0;
    }
  });

  // Highest score wins; ties broken by quiz order of paths.
  const order: PathId[] = ["builder", "creative", "guardian", "pattern"];
  const path = order.reduce((best, p) => (scores[p] > scores[best] ? p : best), order[0]);

  if (ageValue === "under13") return { blocked: "under13", goal, experience, path, scores };
  return { ageBand: ageValue as AgeBand, goal, experience, path, scores };
}
