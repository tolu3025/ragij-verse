/**
 * VERSE Visual Presentation Catalog & Types.
 *
 * VERSE can present either:
 *  1. One of 10 bespoke, mission-aligned animated visual decks (by topic_id), OR
 *  2. A custom on-the-fly visual deck authored by the AI agent for ANY tech topic!
 */

export type DiagramLayout = "flow" | "compare" | "layers" | "cycle";

export interface VisualNode {
  id: string;
  label: string;
  sub?: string;
  emoji?: string;
  tone?: "default" | "accent" | "mint" | "rose" | "amber" | "sky";
}

export interface VisualStep {
  title: string;
  caption: string;
  /** Which node IDs glow and pulse during this step. */
  highlightIds: string[];
  /** Optional callout pill shown directly on the diagram. */
  callout?: string;
  /** Optional status metrics shown beneath the diagram for this step. */
  metrics?: { label: string; value: string; tone?: "ok" | "bad" | "warn" }[];
}

export interface VisualDeck {
  id: string;
  title: string;
  subtitle: string;
  layout: DiagramLayout;
  accent: string;
  nodes: VisualNode[];
  steps: VisualStep[];
}

export const PRESET_DECKS: Record<string, VisualDeck> = {
  "phishing-url": {
    id: "phishing-url",
    title: "Dissecting a Phishing URL & Trust Boundaries",
    subtitle: "Why the padlock (HTTPS) doesn't mean the site is who it claims to be",
    layout: "flow",
    accent: "#2ee6a6",
    nodes: [
      { id: "proto", label: "https://", sub: "TLS Encryption", emoji: "🔒", tone: "mint" },
      { id: "sub", label: "uniosun-portal.", sub: "Subdomain (decoy)", emoji: "🎭", tone: "sky" },
      { id: "root", label: "free-data-claim.xyz", sub: "ROOT DOMAIN (Owner)", emoji: "🚨", tone: "rose" },
      { id: "path", label: "/login", sub: "Page path", emoji: "📄", tone: "default" },
    ],
    steps: [
      {
        title: "1. The Padlock Trap (https://)",
        caption: "HTTPS only encrypts the tunnel between your phone and the server. Any attacker can get a free TLS certificate in 60 seconds.",
        highlightIds: ["proto"],
        callout: "Encryption ≠ Authenticity",
        metrics: [
          { label: "Traffic Encrypted", value: "YES", tone: "ok" },
          { label: "Proves Identity?", value: "NO", tone: "bad" },
        ],
      },
      {
        title: "2. The Subdomain Decoy",
        caption: "Everything to the left of the root domain can be anything the attacker types — including your school or bank's name.",
        highlightIds: ["sub"],
        callout: "Attackers control subdomains freely",
        metrics: [
          { label: "Looks like", value: "uniosun-portal", tone: "warn" },
          { label: "Owned by school?", value: "NO", tone: "bad" },
        ],
      },
      {
        title: "3. The Real Trust Boundary",
        caption: "Look directly left of the first single '/'. That root domain (free-data-claim.xyz) is who ACTUALLY receives your password.",
        highlightIds: ["root"],
        callout: "Always read right-to-left before the first /",
        metrics: [
          { label: "Actual Owner", value: "free-data-claim.xyz", tone: "bad" },
          { label: "Trust Verdict", value: "PHISHING", tone: "bad" },
        ],
      },
      {
        title: "4. Zero-Trust Habit",
        caption: "Before typing credentials on any link, inspect the root domain first — and verify urgent promos on the official site.",
        highlightIds: ["root", "path"],
        callout: "Check root domain → Verify out-of-band",
        metrics: [
          { label: "Defense", value: "Root Domain Check", tone: "ok" },
          { label: "Account Risk", value: "NEUTRALIZED", tone: "ok" },
        ],
      },
    ],
  },

  "horizontal-scaling": {
    id: "horizontal-scaling",
    title: "Surviving a 10,000-User Traffic Spike",
    subtitle: "How Load Balancers, Caching & Read Replicas eliminate bottlenecks",
    layout: "flow",
    accent: "#f97316",
    nodes: [
      { id: "users", label: "10,000 Users", sub: "Viral spike", emoji: "🔥", tone: "amber" },
      { id: "lb", label: "Load Balancer", sub: "Splits traffic evenly", emoji: "⚖️", tone: "sky" },
      { id: "apps", label: "4× App Servers", sub: "2,500 req/s each", emoji: "🖥️", tone: "mint" },
      { id: "cache", label: "Redis Cache", sub: "Hot reads in 16ms", emoji: "⚡", tone: "accent" },
      { id: "db", label: "Primary + Replica", sub: "Writes & Reads split", emoji: "🗄️", tone: "default" },
    ],
    steps: [
      {
        title: "1. Single Server Meltdown",
        caption: "When 10,000 users hit one server (2,500 req/s max), CPU pegs at 100% and 75% of requests drop.",
        highlightIds: ["users"],
        callout: "Single Point of Failure!",
        metrics: [
          { label: "Load", value: "10,000 req/s", tone: "warn" },
          { label: "Dropped", value: "7,500 /s", tone: "bad" },
        ],
      },
      {
        title: "2. Horizontal Scaling with a Load Balancer",
        caption: "Place a Load Balancer in front to distribute traffic across 4 App Servers. If one server crashes, traffic reroutes automatically.",
        highlightIds: ["lb", "apps"],
        callout: "4 × 2,500 = 10,000 req/s capacity",
        metrics: [
          { label: "Dropped", value: "0 req/s", tone: "ok" },
          { label: "Survives Crash", value: "YES", tone: "ok" },
        ],
      },
      {
        title: "3. The Downstream Database Bottleneck",
        caption: "Now all 4 servers hammer the same Primary DB. Adding a Redis Cache serves 90% of repeated reads from RAM in ~16ms.",
        highlightIds: ["cache"],
        callout: "Fastest DB query = the one you skip",
        metrics: [
          { label: "Cache Hit Rate", value: "90%", tone: "ok" },
          { label: "Read Latency", value: "16 ms", tone: "ok" },
        ],
      },
      {
        title: "4. Full Resilient Topology",
        caption: "Primary DB handles writes while Read Replicas handle remaining reads — keeping p99 latency under 100ms even during a server crash.",
        highlightIds: ["lb", "apps", "cache", "db"],
        callout: "End-to-end scale achieved",
        metrics: [
          { label: "p99 Latency", value: "82 ms", tone: "ok" },
          { label: "Uptime", value: "99.99%", tone: "ok" },
        ],
      },
    ],
  },

  "idempotency-payments": {
    id: "idempotency-payments",
    title: "Stopping Double-Debits with Idempotency Keys",
    subtitle: "How fintech APIs handle flaky 3G networks and impatient retries",
    layout: "flow",
    accent: "#ffb547",
    nodes: [
      { id: "phone", label: "Mobile App", sub: "Sends key: txn_991", emoji: "📱", tone: "sky" },
      { id: "net", label: "Flaky 3G", sub: "Response drops!", emoji: "📡", tone: "rose" },
      { id: "idem", label: "Idempotency Store", sub: "Seen txn_991?", emoji: "🔑", tone: "amber" },
      { id: "ledger", label: "Atomic Ledger", sub: "Debit once", emoji: "🏦", tone: "mint" },
    ],
    steps: [
      {
        title: "1. The Flaky Network Retry",
        caption: "The server debits ₦1,500, but the 200 OK response drops on 3G. The user sees a spinner and taps 'Pay' again.",
        highlightIds: ["phone", "net"],
        callout: "Retries WILL happen in production",
        metrics: [
          { label: "Without Key", value: "₦3,000 debited!", tone: "bad" },
          { label: "Customer Trust", value: "BROKEN", tone: "bad" },
        ],
      },
      {
        title: "2. Deduplicate First with `idempotency_key`",
        caption: "Every checkout generates a unique key (`txn_991`). On retry, the server checks the Idempotency Store BEFORE touching money.",
        highlightIds: ["idem"],
        callout: "Same key = same purchase",
        metrics: [
          { label: "Key", value: "txn_991", tone: "ok" },
          { label: "Duplicate Blocked", value: "YES", tone: "ok" },
        ],
      },
      {
        title: "3. Atomic Debit + Cached Receipt",
        caption: "First request debits the ledger atomically and caches the receipt. Retries 2–5 skip the ledger and return that exact cached receipt.",
        highlightIds: ["idem", "ledger"],
        callout: "5 retries → 1 debit, 5 clean receipts",
        metrics: [
          { label: "Ledger Entries", value: "1", tone: "ok" },
          { label: "Wallet Balance", value: "₦8,500", tone: "ok" },
        ],
      },
    ],
  },

  "offline-sync": {
    id: "offline-sync",
    title: "Offline-First Architecture & Field-Level Merge",
    subtitle: "Keeping rural field apps fast with zero cellular signal",
    layout: "layers",
    accent: "#f97316",
    nodes: [
      { id: "local", label: "Local SQLite / IndexedDB", sub: "Instant 0ms reads & writes offline", emoji: "💾", tone: "mint" },
      { id: "outbox", label: "Outbox Sync Queue", sub: "Holds pending edits until signal returns", emoji: "📤", tone: "amber" },
      { id: "crdt", label: "Field-Level Merge (CRDT)", sub: "Merges Device A + Device B per field", emoji: "🔀", tone: "sky" },
    ],
    steps: [
      {
        title: "1. Write Locally First",
        caption: "Instead of waiting on a dead 4G connection, every save writes directly to Local SQLite on the device in under 2ms.",
        highlightIds: ["local"],
        callout: "Device DB = primary source of truth",
        metrics: [{ label: "Offline Save", value: "Instant (2ms)", tone: "ok" }],
      },
      {
        title: "2. Queue Mutations in the Outbox",
        caption: "Like unsent SMS messages, each offline edit sits safely in the Outbox Queue and replays automatically when signal bars return.",
        highlightIds: ["outbox"],
        callout: "Zero lost observations",
        metrics: [{ label: "Pending Queue", value: "Auto-Replays", tone: "ok" }],
      },
      {
        title: "3. Merge Per-Field, Not Whole-Document",
        caption: "Device A edited `water_ph` while Device B edited `turbidity`. Field-level merge combines both instead of blindly overwriting!",
        highlightIds: ["crdt"],
        callout: "data_loss = 0 · 100% converged",
        metrics: [
          { label: "Device A Edit", value: "water_ph: 7.2 ✓", tone: "ok" },
          { label: "Device B Edit", value: "turbidity: low ✓", tone: "ok" },
        ],
      },
    ],
  },

  "async-queues": {
    id: "async-queues",
    title: "Asynchronous Message Queues & Backoff",
    subtitle: "Delivering 100,000 campus alerts without timing out",
    layout: "flow",
    accent: "#eab308",
    nodes: [
      { id: "api", label: "Admin API", sub: "Returns 202 in 45ms", emoji: "⚡", tone: "sky" },
      { id: "queue", label: "Message Queue", sub: "Buffers 100k jobs", emoji: "📬", tone: "amber" },
      { id: "workers", label: "Rate-Limited Workers", sub: "Exponential backoff", emoji: "👷", tone: "mint" },
      { id: "dlq", label: "Dead-Letter Queue", sub: "Isolates failed jobs", emoji: "🛟", tone: "rose" },
    ],
    steps: [
      {
        title: "1. Decouple the HTTP Request",
        caption: "Never loop over 100,000 users inside an API call. Drop jobs into a Message Queue and respond `202 Accepted` in 45ms.",
        highlightIds: ["api", "queue"],
        callout: "Fast API, durable buffer",
        metrics: [{ label: "API Latency", value: "45 ms", tone: "ok" }],
      },
      {
        title: "2. Respect Provider Rate Limits",
        caption: "Background workers pull small batches at a safe concurrency and use exponential backoff whenever WhatsApp returns 429.",
        highlightIds: ["workers"],
        callout: "Pause → Backoff → Resume cleanly",
        metrics: [{ label: "Delivered", value: "100,000 / 100,000", tone: "ok" }],
      },
      {
        title: "3. Catch Poison Messages in the DLQ",
        caption: "Invalid phone numbers move to a Dead-Letter Queue so one bad record never blocks the other 99,999 students.",
        highlightIds: ["dlq"],
        callout: "Failure isolation",
        metrics: [{ label: "Pipeline Health", value: "100% Resilient", tone: "ok" }],
      },
    ],
  },

  "variables-memory": {
    id: "variables-memory",
    title: "Variables, State & Fail-Safe Guards",
    subtitle: "How software remembers values and reacts to edge cases",
    layout: "flow",
    accent: "#ff9f43",
    nodes: [
      { id: "dest", label: "destination", sub: "'Main Library' (string)", emoji: "📍", tone: "sky" },
      { id: "speed", label: "speed", sub: "5 (number)", emoji: "⚡", tone: "amber" },
      { id: "batt", label: "battery", sub: "10 (number)", emoji: "🔋", tone: "rose" },
      { id: "guard", label: "if battery < 15:", sub: "→ 'Charging Dock'", emoji: "🛡️", tone: "mint" },
    ],
    steps: [
      {
        title: "1. Variables Are Labelled Memory Boxes",
        caption: "Text goes inside quotes (`'Main Library'`), numbers stand alone (`5`), and empty state is `None`.",
        highlightIds: ["dest", "speed"],
        callout: "Name + Value + Data Type",
      },
      {
        title: "2. Checking State with Conditions",
        caption: "Before moving, Unit-04 checks `battery < 15`. When battery is 10%, the condition evaluates to `True`.",
        highlightIds: ["batt", "guard"],
        callout: "10 < 15 is True → override!",
      },
      {
        title: "3. Safe Override in Action",
        caption: "The fail-safe reassigns `destination = 'Charging Dock'` so the robot never dies mid-courtyard.",
        highlightIds: ["guard", "dest"],
        callout: "Real engineers design for edge cases",
      },
    ],
  },

  "routing-graphs": {
    id: "routing-graphs",
    title: "Weighted Graphs & Shortest-Path Routing",
    subtitle: "How Google Maps beats Lagos & campus rush-hour traffic",
    layout: "flow",
    accent: "#7c8cff",
    nodes: [
      { id: "nodes", label: "Intersections", sub: "Graph Nodes (H1..H4)", emoji: "📍", tone: "sky" },
      { id: "edges", label: "Roads", sub: "Weighted Edges (mins)", emoji: "🛣️", tone: "amber" },
      { id: "trap", label: "Main Gate (14m)", sub: "Short km, heavy jam", emoji: "🚦", tone: "rose" },
      { id: "opt", label: "Inner Path (17m)", sub: "Connects all 4 hostels", emoji: "🏍️", tone: "mint" },
    ],
    steps: [
      {
        title: "1. Maps Are Graphs in Memory",
        caption: "Routing engines turn physical geography into Nodes (intersections/hostels) connected by Weighted Edges (travel time).",
        highlightIds: ["nodes", "edges"],
        callout: "Optimize time weight, not just km",
      },
      {
        title: "2. Why Shorter Distance Can Be Slower",
        caption: "A 2 km road stuck in traffic (14 min) costs more than a clear 3.5 km road (8 min). Traffic updates edge weights live.",
        highlightIds: ["trap"],
        callout: "Avoid high-weight bottlenecks",
      },
      {
        title: "3. Optimal Tour Found",
        caption: "By chaining low-weight edges (5m + 6m + 6m = 17m), the rider hits all 4 hostels under the 19-minute target.",
        highlightIds: ["opt"],
        callout: "17 min optimal tour!",
      },
    ],
  },

  "ml-training-shift": {
    id: "ml-training-shift",
    title: "ML Data Pipelines & Distribution Shift",
    subtitle: "Why studio-trained AI models fail in real-world campus lighting",
    layout: "flow",
    accent: "#a78bfa",
    nodes: [
      { id: "label", label: "Ground Truth", sub: "Clean labeled samples", emoji: "🏷️", tone: "sky" },
      { id: "train", label: "Model Training", sub: "Learns visual patterns", emoji: "🧠", tone: "accent" },
      { id: "skew", label: "Production Skew", sub: "Night + crushed bottles", emoji: "🌙", tone: "rose" },
      { id: "aug", label: "Augmentations", sub: "Low-light + rotation", emoji: "✨", tone: "mint" },
    ],
    steps: [
      {
        title: "1. Garbage In, Garbage Out",
        caption: "Every ML pipeline starts with clean ground-truth labels. Mislabeled bottles teach the model wrong boundaries.",
        highlightIds: ["label", "train"],
        callout: "Production ML is 80% data quality",
      },
      {
        title: "2. Training-Serving Skew",
        caption: "Studio photos look bright and upright — but real campus bins see crushed bottles at 8 PM! Accuracy drops to 61%.",
        highlightIds: ["skew"],
        callout: "Distribution shift breaks naive models",
        metrics: [{ label: "Night Accuracy", value: "61%", tone: "bad" }],
      },
      {
        title: "3. Targeted Data Augmentation",
        caption: "Adding low-light filters and crushed/rotated angles makes training match production reality — pushing accuracy to 94%.",
        highlightIds: ["aug", "train"],
        callout: "61% → 94% validation accuracy!",
        metrics: [{ label: "Retrained Accuracy", value: "94%", tone: "ok" }],
      },
    ],
  },

  "web-box-model": {
    id: "web-box-model",
    title: "DOM Tree & CSS Box Model",
    subtitle: "How browsers turn HTML tags and CSS spacing into clean UI cards",
    layout: "layers",
    accent: "#5fc8ff",
    nodes: [
      { id: "dom", label: "DOM Tree", sub: "div.card → h1, p, button", emoji: "🌳", tone: "sky" },
      { id: "pad", label: "Padding (24px)", sub: "Breathing room INSIDE the card", emoji: "📦", tone: "mint" },
      { id: "rad", label: "Border-Radius (16px)", sub: "Softens card corners", emoji: "✨", tone: "amber" },
    ],
    steps: [
      {
        title: "1. Structure First (HTML)",
        caption: "HTML defines meaning: `<h1>` is the main heading, `<p>` is bio text, `<button>` is an interactive action.",
        highlightIds: ["dom"],
        callout: "Semantic tags = accessible web",
      },
      {
        title: "2. Breathing Room (Padding)",
        caption: "Without padding, text collides with the card edge. `padding: 24px` creates comfortable inner space.",
        highlightIds: ["pad"],
        callout: "Padding = inner space",
      },
      {
        title: "3. Polish (Border Radius)",
        caption: "`border-radius: 16px` rounds the container edges so your Digital Identity Card feels like a real product.",
        highlightIds: ["rad"],
        callout: "Shipped to your profile!",
      },
    ],
  },

  "ui-hierarchy": {
    id: "ui-hierarchy",
    title: "Visual Hierarchy, WCAG Contrast & 8px Grids",
    subtitle: "Turning cluttered screens into effortless interfaces",
    layout: "compare",
    accent: "#ff5fa2",
    nodes: [
      { id: "contrast", label: "WCAG AA (≥ 4.5:1)", sub: "Readable text & buttons", emoji: "👁️", tone: "mint" },
      { id: "primary", label: "Primary Action", sub: "1.3x+ scale Play CTA", emoji: "▶️", tone: "amber" },
      { id: "grid", label: "8px Spatial Grid", sub: "8 / 16 / 24px rhythm", emoji: "📐", tone: "sky" },
      { id: "type", label: "≤ 2 Font Weights", sub: "Clean scannable type", emoji: "🔤", tone: "accent" },
    ],
    steps: [
      {
        title: "1. Fix Contrast First",
        caption: "Light gray on white fails accessibility. Aim for at least 4.5:1 contrast (WCAG AA) so every user can read effortlessly.",
        highlightIds: ["contrast"],
        callout: "Contrast ≥ 4.5:1 = WCAG AA",
      },
      {
        title: "2. Make the Primary Action Unmistakable",
        caption: "When all 5 buttons look identical, users hesitate. Scale up and accent the one action that matters most (Play).",
        highlightIds: ["primary"],
        callout: "Guide the eye in 0.5 seconds",
      },
      {
        title: "3. Lock to an 8px Grid & Tight Typography",
        caption: "Consistent 8px spacing multiples and max 2 font weights make any interface feel calm and professional.",
        highlightIds: ["grid", "type"],
        callout: "Design systems = repeatable polish",
      },
    ],
  },
};

/** Default visual deck mapped to each playable mission ID. */
export const MISSION_DEFAULT_DECK: Record<string, string> = {
  "MSN-SEC-001": "phishing-url",
  "MSN-SYS-001": "horizontal-scaling",
  "MSN-SYS-002": "idempotency-payments",
  "MSN-SYS-003": "offline-sync",
  "MSN-ENG-001": "horizontal-scaling",
  "MSN-ENG-002": "async-queues",
  "MSN-SWE-001": "variables-memory",
  "MSN-SWE-002": "variables-memory",
  "MSN-DAT-001": "routing-graphs",
  "MSN-AI-001": "ml-training-shift",
  "MSN-WEB-001": "web-box-model",
  "MSN-DES-001": "ui-hierarchy",
};

export interface StageCommand {
  action: "present" | "step" | "close" | "cbt";
  deck?: VisualDeck;
  stepIndex?: number;
  callout?: string;
  topic?: string;
  missionId?: string;
}

/**
 * Resolves an AI tool call (`present_visual`) into a ready-to-render VisualDeck.
 * Supports either a preset `topic_id` OR a custom AI-generated deck!
 */
export function resolveDeckFromTool(args: Record<string, unknown>): VisualDeck {
  const topicId = typeof args.topic_id === "string" ? args.topic_id.trim() : "";
  if (topicId && PRESET_DECKS[topicId]) {
    return PRESET_DECKS[topicId];
  }

  const title = typeof args.title === "string" && args.title.trim() ? args.title.trim() : "VERSE Visual Explainer";
  const subtitle = typeof args.subtitle === "string" ? args.subtitle.trim() : "Live interactive walkthrough";
  const layout: DiagramLayout =
    args.layout === "compare" || args.layout === "layers" || args.layout === "cycle" ? args.layout : "flow";

  const rawNodes = Array.isArray(args.nodes) ? args.nodes : [];
  const nodes: VisualNode[] = rawNodes.slice(0, 6).map((n, idx) => {
    const obj = (n ?? {}) as Record<string, unknown>;
    return {
      id: typeof obj.id === "string" && obj.id ? obj.id : `n${idx + 1}`,
      label: typeof obj.label === "string" && obj.label ? obj.label : `Step ${idx + 1}`,
      sub: typeof obj.sub === "string" ? obj.sub : undefined,
      emoji: typeof obj.emoji === "string" ? obj.emoji : "⚡",
      tone: (["default", "accent", "mint", "rose", "amber", "sky"].includes(String(obj.tone))
        ? obj.tone
        : "sky") as VisualNode["tone"],
    };
  });

  const rawSteps = Array.isArray(args.steps) ? args.steps : [];
  const steps: VisualStep[] = rawSteps.slice(0, 6).map((st, idx) => {
    const obj = (st ?? {}) as Record<string, unknown>;
    const hl = Array.isArray(obj.highlight_ids)
      ? obj.highlight_ids.map(String)
      : Array.isArray(obj.highlightIds)
      ? obj.highlightIds.map(String)
      : nodes[idx]
      ? [nodes[idx].id]
      : [];
    return {
      title: typeof obj.title === "string" && obj.title ? obj.title : `Step ${idx + 1}`,
      caption: typeof obj.caption === "string" ? obj.caption : "",
      highlightIds: hl,
      callout: typeof obj.callout === "string" ? obj.callout : undefined,
    };
  });

  if (!nodes.length) {
    return PRESET_DECKS["horizontal-scaling"];
  }
  if (!steps.length) {
    nodes.forEach((n, i) => {
      steps.push({
        title: `${i + 1}. ${n.label}`,
        caption: n.sub ?? `Focus on ${n.label}.`,
        highlightIds: [n.id],
      });
    });
  }

  return {
    id: `custom-${Date.now()}`,
    title,
    subtitle,
    layout,
    accent: "#8b5cff",
    nodes,
    steps,
  };
}

export const PRESET_TOPIC_IDS = Object.keys(PRESET_DECKS);
