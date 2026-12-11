export interface CbtQuestion {
  id: string;
  type: "mcq" | "tf";
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CbtExam {
  title: string;
  topic: string;
  missionId?: string;
  questions: CbtQuestion[];
}

/**
 * Curated 10-question fallback bank (mix of Multiple Choice + True/False)
 * covering VERSE's core tracks so /cbt always works instantly even offline.
 */
const BANK: Record<string, CbtQuestion[]> = {
  systems: [
    {
      id: "sys1",
      type: "mcq",
      prompt: "10,000 users hit a single server rated for 2,500 req/s. What eliminates this Single Point of Failure?",
      options: [
        "Place a Load Balancer in front of 4+ App Servers",
        "Minify the CSS files",
        "Restart the server every 10 minutes",
        "Rename the database tables",
      ],
      correctIndex: 0,
      explanation: "Horizontal scaling behind a Load Balancer splits traffic across multiple servers and survives node crashes.",
    },
    {
      id: "sys2",
      type: "tf",
      prompt: "True or False: Adding more App Servers automatically eliminates database read bottlenecks.",
      options: ["True", "False"],
      correctIndex: 1,
      explanation: "False — scaling app servers moves the bottleneck downstream to the Primary Database unless you add caching or read replicas.",
    },
    {
      id: "sys3",
      type: "mcq",
      prompt: "Why do fintech APIs require an `idempotency_key` on payment requests?",
      options: [
        "To encrypt the user's password",
        "To ensure network retries don't debit the customer's wallet twice",
        "To compress JSON payloads",
        "To speed up CSS rendering",
      ],
      correctIndex: 1,
      explanation: "Flaky networks cause retries; an idempotency key lets the server detect duplicates and return the cached receipt.",
    },
    {
      id: "sys4",
      type: "tf",
      prompt: "True or False: An in-memory Redis cache serves repeated hot reads much faster than scanning an unindexed disk database.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — serving hot reads from RAM avoids repeated disk scans and can cut latency from seconds to milliseconds.",
    },
    {
      id: "sys5",
      type: "mcq",
      prompt: "In an offline-first field app, what is the role of the Outbox Sync Queue?",
      options: [
        "Deleting old records when battery is low",
        "Holding pending local mutations and replaying them once signal returns",
        "Blocking users from saving forms without 4G",
        "Sending email newsletters",
      ],
      correctIndex: 1,
      explanation: "The Outbox Queue tracks offline changes safely so they sync automatically when connectivity returns.",
    },
    {
      id: "sys6",
      type: "mcq",
      prompt: "Two offline devices edit different fields of the same record. Which conflict policy preserves BOTH edits?",
      options: [
        "Blind Last-Write-Wins on the whole document",
        "Always keep the server copy",
        "Field-Level Merge (CRDT / per-field timestamps)",
        "Delete the record",
      ],
      correctIndex: 2,
      explanation: "Field-level merge combines independent field updates instead of overwriting the entire record.",
    },
    {
      id: "sys7",
      type: "tf",
      prompt: "True or False: Looping through 100,000 WhatsApp alert calls synchronously inside a single HTTP request is reliable at scale.",
      options: ["True", "False"],
      correctIndex: 1,
      explanation: "False — rate limits or timeouts will abort the HTTP request mid-loop; use an async Message Queue + workers.",
    },
    {
      id: "sys8",
      type: "mcq",
      prompt: "What is a Dead-Letter Queue (DLQ) used for in an async messaging pipeline?",
      options: [
        "Speeding up DNS lookups",
        "Isolating persistently failing messages so they don't block healthy jobs",
        "Storing static website images",
        "Managing user sessions",
      ],
      correctIndex: 1,
      explanation: "A DLQ catches poison/failed jobs for inspection without stalling the main worker queue.",
    },
    {
      id: "sys9",
      type: "mcq",
      prompt: "When a third-party API returns `429 Too Many Requests`, what retry strategy should background workers use?",
      options: [
        "Retry 1,000 times immediately in a tight loop",
        "Exponential backoff with jitter",
        "Crash the entire server",
        "Drop all remaining jobs permanently",
      ],
      correctIndex: 1,
      explanation: "Exponential backoff pauses progressively longer between retries so rate-limited providers recover smoothly.",
    },
    {
      id: "sys10",
      type: "tf",
      prompt: "True or False: Before buying a bigger server, good engineers profile where latency is actually spent.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — throwing expensive CPU at an unindexed database bottleneck wastes money without fixing latency.",
    },
  ],

  security: [
    {
      id: "sec1",
      type: "mcq",
      prompt: "In `https://uniosun-portal.free-data-claim.xyz/login`, which part proves who actually owns the site?",
      options: ["https://", "uniosun-portal.", "free-data-claim.xyz", "/login"],
      correctIndex: 2,
      explanation: "The root domain immediately before the first single `/` defines real ownership — subdomains can say anything.",
    },
    {
      id: "sec2",
      type: "tf",
      prompt: "True or False: Seeing the HTTPS padlock guarantees a website is legitimate and not a phishing page.",
      options: ["True", "False"],
      correctIndex: 1,
      explanation: "False — HTTPS only encrypts traffic in transit; any attacker can get a valid TLS certificate for a spoofed domain.",
    },
    {
      id: "sec3",
      type: "mcq",
      prompt: "Why is storing raw plain-text passwords in a database dangerous?",
      options: [
        "It makes the CSS load slower",
        "Anyone who breaches the database immediately gets every user's actual password",
        "Browsers refuse to render plain text",
        "Databases cannot store strings",
      ],
      correctIndex: 1,
      explanation: "Passwords must be hashed with a strong salted algorithm so leaked databases don't expose real credentials.",
    },
    {
      id: "sec4",
      type: "tf",
      prompt: "True or False: A subdomain like `bank-verify.attacker.com` is controlled by `attacker.com`, not the bank.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — whoever owns the root domain (`attacker.com`) can create unlimited subdomains to mimic trusted brands.",
    },
    {
      id: "sec5",
      type: "mcq",
      prompt: "What is the safest way to verify an urgent 'free data' link sent in a student group chat?",
      options: [
        "Log in quickly before it expires",
        "Forward it to 5 friends first",
        "Check the official campus website or notice board directly (out-of-band)",
        "Trust it if it uses HTTPS",
      ],
      correctIndex: 2,
      explanation: "Out-of-band verification on an official channel stops social-engineering and urgency traps.",
    },
    {
      id: "sec6",
      type: "mcq",
      prompt: "What makes a password have higher entropy (harder to crack)?",
      options: [
        "Using your birth year",
        "Longer length combining unpredictable words/characters",
        "Using 'password123' across all apps",
        "Keeping it under 6 characters",
      ],
      correctIndex: 1,
      explanation: "Length and unpredictability dramatically increase the search space against brute-force attacks.",
    },
    {
      id: "sec7",
      type: "tf",
      prompt: "True or False: Input sanitization and parameterized queries help defend against SQL injection.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — parameterized queries keep user input separate from executable SQL commands.",
    },
    {
      id: "sec8",
      type: "mcq",
      prompt: "Why does checking `if (password.length > 0)` fail as a login check?",
      options: [
        "It only checks that something was typed, never whether it matches the real password",
        "It rejects valid passwords",
        "JavaScript doesn't have `.length`",
        "It encrypts the username",
      ],
      correctIndex: 0,
      explanation: "Any non-empty string like `'a'` passes `length > 0` — authentication must verify the actual credential.",
    },
    {
      id: "sec9",
      type: "tf",
      prompt: "True or False: Reusing the same password across multiple sites increases your risk if one site gets breached.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — attackers run credential-stuffing attacks using leaked email/password pairs on other services.",
    },
    {
      id: "sec10",
      type: "mcq",
      prompt: "What does TLS (`https://`) actually protect?",
      options: [
        "The identity of the company's CEO",
        "Data in transit between your device and the server from eavesdropping/tampering",
        "Your phone battery life",
        "Whether the website's offer is honest",
      ],
      correctIndex: 1,
      explanation: "TLS secures the transport channel against man-in-the-middle interception, not the trustworthiness of the site owner.",
    },
  ],

  general: [
    {
      id: "gen1",
      type: "mcq",
      prompt: "In Python or JavaScript, what is a variable?",
      options: [
        "A labelled box in memory that stores a value",
        "A type of web browser",
        "A network cable",
        "A graphic design font",
      ],
      correctIndex: 0,
      explanation: "Variables store named values (strings, numbers, booleans) that programs read and update.",
    },
    {
      id: "gen2",
      type: "tf",
      prompt: "True or False: In Python, text strings like `'Main Library'` must be wrapped in quotes, while numbers like `5` do not.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — quotes distinguish text strings from variable names and numeric values.",
    },
    {
      id: "gen3",
      type: "mcq",
      prompt: "Which HTML tag represents the main top-level heading on a webpage?",
      options: ["<p>", "<h1>", "<button>", "<div>"],
      correctIndex: 1,
      explanation: "`<h1>` defines the primary document heading for both visual hierarchy and accessibility.",
    },
    {
      id: "gen4",
      type: "mcq",
      prompt: "Which CSS property adds breathing room INSIDE a `.card` container around its text?",
      options: ["border-radius", "padding", "color", "font-weight"],
      correctIndex: 1,
      explanation: "Padding creates inner space between a box's content and its border.",
    },
    {
      id: "gen5",
      type: "tf",
      prompt: "True or False: A WCAG AA contrast ratio requires at least `4.5:1` for normal body text.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — 4.5:1 ensures text remains readable for users across lighting conditions and vision levels.",
    },
    {
      id: "gen6",
      type: "mcq",
      prompt: "How does a routing engine like Google Maps model a city road network in memory?",
      options: [
        "Intersections as Nodes; Roads as Weighted Edges",
        "Roads as CSS classes",
        "Cars as HTML tags",
        "Buildings as booleans",
      ],
      correctIndex: 0,
      explanation: "Weighted graphs allow shortest-path algorithms to optimize travel time dynamically.",
    },
    {
      id: "gen7",
      type: "tf",
      prompt: "True or False: The shortest route by kilometers is always the fastest route during rush-hour traffic.",
      options: ["True", "False"],
      correctIndex: 1,
      explanation: "False — heavy congestion increases time-cost weights, making a slightly longer clear road faster.",
    },
    {
      id: "gen8",
      type: "mcq",
      prompt: "An AI trash-sorting model trained only on bright studio photos fails at night. What is this called?",
      options: [
        "CSS overflow",
        "Training-serving skew / data distribution shift",
        "SQL injection",
        "Load balancing",
      ],
      correctIndex: 1,
      explanation: "When real-world production inputs differ from training data, model accuracy drops until you augment/retrain.",
    },
    {
      id: "gen9",
      type: "mcq",
      prompt: "If an emergency ambulance approaches a smart traffic intersection, why should `if ambulance_detected:` be checked FIRST?",
      options: [
        "So high-priority emergency interrupts preempt normal car-count rules",
        "Because Python requires it alphabetically",
        "To save CSS memory",
        "It doesn't matter what order `if` checks run",
      ],
      correctIndex: 0,
      explanation: "Evaluating emergency conditions first guarantees safety-critical preemption.",
    },
    {
      id: "gen10",
      type: "tf",
      prompt: "True or False: Good engineers test edge cases (like `battery == 15` or `cars_waiting == 3`), not just happy paths.",
      options: ["True", "False"],
      correctIndex: 0,
      explanation: "True — boundary values are where off-by-one bugs most commonly hide.",
    },
  ],
};

export function fallbackCbt(topic: string, missionId?: string): CbtExam {
  const lower = `${topic} ${missionId ?? ""}`.toLowerCase();
  const key =
    /sec|phish|login|url|vault|cyber|password|tls|https/.test(lower)
      ? "security"
      : /sys|eng|scale|load|cache|idemp|offline|queue|budget|api|latency/.test(lower)
      ? "systems"
      : "general";
  return {
    title: topic ? `${topic} — CBT Challenge` : "VERSE Tech Readiness CBT",
    topic: topic || "Core Tech Foundations",
    missionId,
    questions: BANK[key],
  };
}
