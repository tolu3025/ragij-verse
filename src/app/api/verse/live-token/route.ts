import { NextRequest, NextResponse } from "next/server";
import { authHeaders, fetchOpenAI, hasKey, OPENAI_BASE, REALTIME_MODEL, VERSE_VOICE } from "@/lib/server/openai";
import { STAGE_TOOLS_REALTIME } from "@/lib/server/stageTools";
import { readContext } from "@/lib/server/context";
import { buildSystemPrompt } from "@/lib/persona";

export const runtime = "nodejs";

const MISSION_TOOLS = [
  {
    type: "function",
    name: "get_learner_code",
    description: "Returns the learner's current code in the mission editor. Call before commenting on their code.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    type: "function",
    name: "run_checks",
    description:
      "Runs the learner's code against the mission checks and returns which pass/fail plus any error and console output.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    type: "function",
    name: "reveal_next_hint",
    description: "Reveals the next written hint on the learner's screen. Use when a spoken nudge wasn't enough.",
    parameters: { type: "object", properties: {}, required: [] },
  },
];

/**
 * Mints a single-use ephemeral OpenAI Realtime client secret so the master
 * OPENAI_API_KEY never reaches the browser. The browser then connects directly
 * to OpenAI over WebRTC for full-duplex voice with barge-in.
 */
export async function POST(req: NextRequest) {
  if (!hasKey()) {
    return NextResponse.json({ error: "Voice needs OPENAI_API_KEY in .env.local" }, { status: 503 });
  }

  const body = await req.json().catch(() => ({}));
  const ctx = readContext(body);

  const instructions = buildSystemPrompt({
    profile: ctx.profile,
    memory: ctx.memory,
    completedMissionIds: ctx.completed,
    progress: ctx.progress,
    mission: ctx.mission,
    channel: "voice",
  });

  const sessionConfig: Record<string, unknown> = {
    type: "realtime",
    model: REALTIME_MODEL,
    instructions,
    audio: {
      input: {
        noise_reduction: { type: "far_field" },
        turn_detection: {
          type: "semantic_vad",
          eagerness: "low",
          create_response: true,
          interrupt_response: true,
        },
      },
      output: {
        voice: VERSE_VOICE,
      },
    },
  };

  sessionConfig.tools = ctx.mission ? [...MISSION_TOOLS, ...STAGE_TOOLS_REALTIME] : STAGE_TOOLS_REALTIME;
  sessionConfig.tool_choice = "auto";

  try {
    const res = await fetchOpenAI(`${OPENAI_BASE}/realtime/client_secrets`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        expires_after: { anchor: "created_at", seconds: 600 },
        session: sessionConfig,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `OpenAI Realtime error (${res.status})`;
      console.error("OpenAI live-token error", res.status, data);
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    const token = data.value ?? data.client_secret?.value;
    if (!token) {
      console.error("Unexpected client_secrets payload", data);
      return NextResponse.json({ error: "No ephemeral token returned by OpenAI" }, { status: 502 });
    }

    return NextResponse.json({
      token,
      model: REALTIME_MODEL,
      voice: VERSE_VOICE,
    });
  } catch (e) {
    console.error("live-token error", e);
    const cause = (e as { cause?: { code?: string } })?.cause?.code;
    const msg =
      cause === "UND_ERR_CONNECT_TIMEOUT"
        ? "Connection to OpenAI timed out — tap the mic to try again."
        : "Couldn't reach OpenAI Realtime — check your connection and try again.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
