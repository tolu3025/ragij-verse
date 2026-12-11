import { NextRequest, NextResponse } from "next/server";
import {
  apiKey,
  authHeaders,
  fetchOpenAI,
  hasKey,
  OPENAI_BASE,
  TEXT_MODEL,
  TRANSCRIBE_MODEL,
  VERSE_VOICE,
} from "@/lib/server/openai";
import { STAGE_TOOLS_CHAT } from "@/lib/server/stageTools";
import { readContext } from "@/lib/server/context";
import { buildSystemPrompt } from "@/lib/persona";
import { resolveDeckFromTool, type StageCommand } from "@/lib/visuals";

export const runtime = "nodejs";

interface InMsg {
  role: "user" | "verse";
  text: string;
}

interface ChatMsg {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
}

async function transcribeAudio(file: File): Promise<string> {
  const models = [TRANSCRIBE_MODEL, "whisper-1"];
  let lastErr = "Transcription failed";

  for (const model of models) {
    const fd = new FormData();
    fd.append("file", file, file.name || "voice-note.webm");
    fd.append("model", model);

    const res = await fetchOpenAI(`${OPENAI_BASE}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey()}` },
      body: fd,
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const text = typeof data?.text === "string" ? data.text.trim() : "";
      return text;
    }
    lastErr = await res.text().catch(() => `HTTP ${res.status}`);
  }

  throw new Error(lastErr);
}

async function synthesizeVoiceNote(text: string): Promise<string | null> {
  const clean = text.replace(/`+/g, "").slice(0, 900).trim();
  if (!clean) return null;

  const attempts = [
    {
      model: "gpt-4o-mini-tts",
      voice: VERSE_VOICE,
      instructions:
        "Speak in a warm, natural, clear Nigerian African English accent and cadence (articulate young Nigerian tech mentor — NOT British English). Friendly, natural pacing.",
    },
    { model: "tts-1", voice: "alloy" },
  ];

  for (const cfg of attempts) {
    try {
      const res = await fetchOpenAI(`${OPENAI_BASE}/audio/speech`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          model: cfg.model,
          voice: cfg.voice,
          input: clean,
          response_format: "mp3",
          ...(cfg.instructions ? { instructions: cfg.instructions } : {}),
        }),
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        return `data:audio/mpeg;base64,${buf.toString("base64")}`;
      }
    } catch {
      // try fallback
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  if (!hasKey()) {
    return NextResponse.json(
      {
        transcript: "(Voice note recorded — add OPENAI_API_KEY in .env.local to transcribe)",
        reply: "I received your voice note, but I need OPENAI_API_KEY configured to transcribe and reply with voice.",
        audioDataUrl: null,
        stageCommands: [],
      },
      { status: 200 }
    );
  }

  try {
    const form = await req.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0) {
      return NextResponse.json({ error: "No audio file received." }, { status: 400 });
    }

    let rawCtx: Record<string, unknown> = {};
    const ctxStr = form.get("context");
    if (typeof ctxStr === "string") {
      try {
        rawCtx = JSON.parse(ctxStr);
      } catch {
        rawCtx = {};
      }
    }

    const ctx = readContext(rawCtx);
    const prevMsgs: InMsg[] = Array.isArray(rawCtx.messages) ? (rawCtx.messages as InMsg[]).slice(-14) : [];

    // 1. Transcribe the learner's WhatsApp-style voice note
    const transcript = await transcribeAudio(audio);
    if (!transcript) {
      return NextResponse.json({
        transcript: "(Couldn't catch words — try speaking a bit closer to the mic)",
        reply: "I got your voice note, but it sounded super quiet! Try recording again a little closer to your mic.",
        audioDataUrl: null,
        stageCommands: [],
      });
    }

    // 2. Ask VERSE to reply naturally (short & voice-note friendly, with Stage/CBT tools)
    const systemInstruction =
      buildSystemPrompt({
        profile: ctx.profile,
        memory: ctx.memory,
        completedMissionIds: ctx.completed,
        progress: ctx.progress,
        mission: ctx.mission,
        channel: "voice",
      }) +
      "\n\nThe learner just sent you a WhatsApp-style voice note. Reply warmly in 2–4 natural spoken sentences (no markdown lists or code fences) so your voice note reply sounds great when played back.";

    const chatMessages: ChatMsg[] = [{ role: "system", content: systemInstruction }];
    for (const m of prevMsgs) {
      if (!m.text?.trim()) continue;
      chatMessages.push({
        role: m.role === "verse" ? "assistant" : "user",
        content: String(m.text).slice(0, 2000),
      });
    }
    chatMessages.push({ role: "user", content: transcript });

    const stageCommands: StageCommand[] = [];

    const firstRes = await fetchOpenAI(`${OPENAI_BASE}/chat/completions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        model: TEXT_MODEL,
        messages: chatMessages,
        temperature: 0.8,
        max_tokens: 420,
        tools: STAGE_TOOLS_CHAT,
        tool_choice: "auto",
      }),
    });

    if (!firstRes.ok) {
      const err = await firstRes.text().catch(() => "Chat error");
      return NextResponse.json({ error: `VERSE reply failed: ${err}` }, { status: 502 });
    }

    const firstJson = await firstRes.json();
    const firstMsg = firstJson?.choices?.[0]?.message;
    let replyText = typeof firstMsg?.content === "string" ? firstMsg.content.trim() : "";

    if (Array.isArray(firstMsg?.tool_calls) && firstMsg.tool_calls.length > 0) {
      const followUp: ChatMsg[] = [...chatMessages, firstMsg];
      for (const tc of firstMsg.tool_calls) {
        const fnName = tc?.function?.name;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc?.function?.arguments || "{}");
        } catch {
          args = {};
        }

        let toolResult = "ok";
        if (fnName === "present_visual") {
          const deck = resolveDeckFromTool(args);
          const stepIndex = typeof args.step_index === "number" ? args.step_index : 0;
          stageCommands.push({
            action: "present",
            deck,
            stepIndex,
            callout: typeof args.callout === "string" ? args.callout : undefined,
          });
          toolResult = `Visual "${deck.title}" opened on step ${stepIndex + 1}.`;
        } else if (fnName === "highlight_step") {
          const stepIndex = typeof args.step_index === "number" ? args.step_index : 0;
          stageCommands.push({
            action: "step",
            stepIndex,
            callout: typeof args.callout === "string" ? args.callout : undefined,
          });
          toolResult = `Highlighted step ${stepIndex + 1}.`;
        } else if (fnName === "close_visual") {
          stageCommands.push({ action: "close" });
          toolResult = "Closed visual stage.";
        } else if (fnName === "launch_cbt") {
          stageCommands.push({
            action: "cbt",
            topic: typeof args.topic === "string" ? args.topic : undefined,
            missionId: typeof args.mission_id === "string" ? args.mission_id : undefined,
          });
          toolResult = "Launched 10-question CBT Arena.";
        }

        followUp.push({
          role: "tool",
          tool_call_id: tc.id,
          content: toolResult,
        });
      }

      const secondRes = await fetchOpenAI(`${OPENAI_BASE}/chat/completions`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          model: TEXT_MODEL,
          messages: followUp,
          temperature: 0.8,
          max_tokens: 360,
        }),
      });
      if (secondRes.ok) {
        const secondJson = await secondRes.json();
        const secondText = secondJson?.choices?.[0]?.message?.content;
        if (typeof secondText === "string" && secondText.trim()) {
          replyText = secondText.trim();
        }
      }
    }

    if (!replyText) {
      replyText = "Got your voice note! Let's tackle that together.";
    }

    // 3. Synthesize VERSE's playable WhatsApp-style Voice Note reply
    const audioDataUrl = await synthesizeVoiceNote(replyText);

    return NextResponse.json({
      transcript,
      reply: replyText,
      audioDataUrl,
      stageCommands,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Voice note failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
