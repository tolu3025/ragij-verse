import "server-only";
import dns from "node:dns";

// Prefer IPv4 on dual-stack Windows/ISP networks to avoid IPv6 connect timeouts.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  /* ignore if unsupported */
}

export const OPENAI_BASE = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
export const TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || "gpt-4o-mini";
export const REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL || "gpt-realtime";
export const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe";
export const VERSE_VOICE = process.env.VERSE_VOICE || "verse";

export function hasKey() {
  return !!process.env.OPENAI_API_KEY;
}

export function apiKey() {
  const k = process.env.OPENAI_API_KEY;
  if (!k) throw new Error("OPENAI_API_KEY is not set");
  return k;
}

export function authHeaders() {
  return {
    Authorization: `Bearer ${apiKey()}`,
    "Content-Type": "application/json",
  };
}

/** Retries transient connect timeouts / socket blips to OpenAI. */
export async function fetchOpenAI(url: string, init: RequestInit, attempts = 2): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetch(url, init);
    } catch (err) {
      lastErr = err;
      if (i + 1 < attempts) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }
  throw lastErr;
}
