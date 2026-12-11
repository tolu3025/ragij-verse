/**
 * Daily Discovery (proposal §16): one curiosity hook per day, followed by a
 * mini challenge the learner can talk through with VERSE.
 */
export interface Discovery {
  id: string;
  title: string;
  teaser: string;
  body: string;
  challenge: string;
  concepts: string[];
}

export const DISCOVERIES: Discovery[] = [
  {
    id: "maps",
    title: "How does Google Maps know where you are?",
    teaser: "Your phone is talking to satellites 20,000 km away. Right now.",
    body: "At least 4 GPS satellites send your phone the exact time they sent a signal. Your phone measures how long each signal took to arrive, turns that into distance, and finds the one spot on Earth that fits all those distances. That's called trilateration.",
    challenge: "Can you design a simple system that helps a delivery rider find the shortest route?",
    concepts: ["GPS", "maps", "algorithms", "optimisation"],
  },
  {
    id: "passwords",
    title: "Why doesn't Instagram know your password?",
    teaser: "If they're doing it right, not even their engineers can see it.",
    body: "Good systems never store your password. They store a 'hash' — a scrambled fingerprint that's easy to make but practically impossible to reverse. When you log in, they hash what you typed and compare fingerprints.",
    challenge: "If two people have the same password, should their stored fingerprints look the same? Why might that be a problem?",
    concepts: ["hashing", "security", "privacy"],
  },
  {
    id: "recommend",
    title: "How does TikTok know what you'll watch next?",
    teaser: "It's watching what you skip more than what you like.",
    body: "Recommendation systems turn every video and every person into lists of numbers. Watch time, rewatches, skips and shares nudge your numbers. Videos whose numbers sit close to yours get shown next.",
    challenge: "If you were building a recommendation system for a Lagos food app, what 3 signals would you track?",
    concepts: ["data", "machine learning", "recommendation"],
  },
  {
    id: "websites",
    title: "What actually happens when you type a website address?",
    teaser: "About 6 different computers help you in under a second.",
    body: "Your browser asks a DNS server to turn 'ragih.com' into an IP address, connects to that server, asks for the page, and gets back HTML, CSS and JavaScript — which it then builds into what you see.",
    challenge: "Explain to a friend, in two sentences, why a website might load fast in Lagos but slowly in Kano.",
    concepts: ["DNS", "servers", "HTML"],
  },
  {
    id: "design",
    title: "Why is the 'Buy' button almost always big and bright?",
    teaser: "Your eyes were steered there on purpose.",
    body: "Designers use size, colour, contrast and space to create 'visual hierarchy' — an order your eyes follow without thinking. Good design makes the right action obvious. Dark patterns abuse it.",
    challenge: "Open any app on your phone. What's the one thing it wants you to tap? How did it make that obvious?",
    concepts: ["UI/UX", "visual hierarchy", "ethics"],
  },
];

/** Deterministic discovery for a given day, offset by learner so friends see different ones. */
export function discoveryForDay(dayIndex: number): Discovery {
  return DISCOVERIES[((dayIndex % DISCOVERIES.length) + DISCOVERIES.length) % DISCOVERIES.length];
}
