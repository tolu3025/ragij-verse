import { NextRequest } from "next/server";
import { authHeaders, fetchOpenAI, hasKey, OPENAI_BASE, TEXT_MODEL } from "@/lib/server/openai";
import { STAGE_TOOLS_CHAT } from "@/lib/server/stageTools";
import { readContext } from "@/lib/server/context";
import { buildSystemPrompt } from "@/lib/persona";
import { resolveDeckFromTool, type StageCommand } from "@/lib/visuals";

export const runtime = "nodejs";

interface InMsg {
  role: "user" | "verse";
  text: string;
  imageDataUrl?: string;
  quoted?: { role: "user" | "verse"; text: string } | null;
}

type VisionPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" } };

interface ChatMsg {
  role: "system" | "user" | "assistant" | "tool";
  content: string | VisionPart[] | null;
  tool_call_id?: string;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
}

/**
 * Typed conversation with VERSE over OpenAI Chat Completions (streamed).
 * Supports stage-director tool calls (`present_visual`, `highlight_step`, `close_visual`)
 * emitted as `[[VERSE_STAGE:{...}]]\n` control frames ahead of VERSE's narration.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ctx = readContext(body);
  const mode: "chat" | "greeting" = body.mode === "greeting" ? "greeting" : "chat";
  const messages: InMsg[] = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  const todayChallenge = typeof body.todayChallenge === "string" ? body.todayChallenge.slice(0, 240) : "";

  if (!hasKey()) {
    const name = ctx.profile?.nickname || "friend";
    const text =
      mode === "greeting"
        ? `Hey ${name}! Ready for today's challenge${todayChallenge ? ` (${todayChallenge})` : ""}? How do you want to go about it — dive straight in, or walk through the idea together first?`
        : "I'm in offline mode — add OPENAI_API_KEY to .env.local and restart, then I can actually talk back.";
    return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const systemInstruction = buildSystemPrompt({
    profile: ctx.profile,
    memory: ctx.memory,
    completedMissionIds: ctx.completed,
    progress: ctx.progress,
    mission: ctx.mission,
    channel: "text",
  });

  const chatMessages: ChatMsg[] = [{ role: "system", content: systemInstruction }];

  if (mode === "greeting") {
    chatMessages.push({
      role: "user",
      content: `[The learner just logged into VERSE. Greet them warmly by name in 2–3 short, natural sentences. If you see silent progress or memory from earlier, acknowledge it briefly. Then ask them about today's challenge${
        todayChallenge ? ` (suggested today: ${todayChallenge})` : ""
      } and specifically ask HOW they want to go about it — e.g. jump straight into building, talk through the concept together first, or tackle a different challenge on their mind. Keep it conversational, no bullet lists.]`,
    });
  } else {
    for (const m of messages) {
      const hasImg = m.role === "user" && typeof m.imageDataUrl === "string" && m.imageDataUrl.startsWith("data:image/");
      if (!m.text?.trim() && !hasImg) continue;
      const quotePrefix =
        m.quoted?.text?.trim()
          ? `[Replying to ${m.quoted.role === "verse" ? "VERSE" : "earlier message"}: "${String(m.quoted.text).slice(0, 280)}"]\n`
          : "";
      const textBody = `${quotePrefix}${String(m.text || "").slice(0, 4000)}`.trim();

      if (hasImg && m.imageDataUrl) {
        const parts: VisionPart[] = [
          {
            type: "text",
            text:
              textBody ||
              "Analyze this image carefully, explain what you see, and help me understand or solve what's shown.",
          },
          { type: "image_url", image_url: { url: m.imageDataUrl, detail: "auto" } },
        ];
        chatMessages.push({ role: "user", content: parts });
      } else {
        chatMessages.push({
          role: m.role === "verse" ? "assistant" : "user",
          content: textBody,
        });
      }
    }
  }

  if (chatMessages.length < 2) return new Response("", { status: 400 });

  const encoder = new TextEncoder();

  async function streamOpenAI(msgs: ChatMsg[], withTools: boolean, controller: ReadableStreamDefaultController) {
    const upstream = await fetchOpenAI(`${OPENAI_BASE}/chat/completions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        model: TEXT_MODEL,
        messages: msgs,
        temperature: 0.8,
        max_tokens: 650,
        stream: true,
        ...(withTools ? { tools: STAGE_TOOLS_CHAT, tool_choice: "auto" } : {}),
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => "");
      console.error("OpenAI chat error", upstream.status, errText);
      controller.enqueue(encoder.encode("VERSE couldn't reach OpenAI just now. Try again in a moment."));
      return null;
    }

    const decoder = new TextDecoder();
    const reader = upstream.body.getReader();
    let buf = "";
    const toolAcc: Record<number, { id: string; name: string; arguments: string }> = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed.choices?.[0]?.delta;
          if (delta?.content) controller.enqueue(encoder.encode(delta.content));
          if (Array.isArray(delta?.tool_calls)) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index ?? 0;
              if (!toolAcc[idx]) toolAcc[idx] = { id: tc.id || `tc_${idx}`, name: "", arguments: "" };
              if (tc.id) toolAcc[idx].id = tc.id;
              if (tc.function?.name) toolAcc[idx].name += tc.function.name;
              if (tc.function?.arguments) toolAcc[idx].arguments += tc.function.arguments;
            }
          }
        } catch {
          /* ignore partial frames */
        }
      }
    }

    const calls = Object.values(toolAcc);
    return calls.length ? calls : null;
  }

  const readable = new ReadableStream({
    async start(controller) {
      try {
        const calls = await streamOpenAI(chatMessages, mode === "chat", controller);
        if (calls && calls.length) {
          const assistantToolMsg: ChatMsg = {
            role: "assistant",
            content: null,
            tool_calls: calls.map((c) => ({
              id: c.id,
              type: "function",
              function: { name: c.name, arguments: c.arguments },
            })),
          };
          const toolResultMsgs: ChatMsg[] = [];

          for (const c of calls) {
            let parsedArgs: Record<string, unknown> = {};
            try {
              parsedArgs = JSON.parse(c.arguments || "{}");
            } catch {}

            let cmd: StageCommand | null = null;
            let toolReply: Record<string, unknown> = { ok: true };

            if (c.name === "present_visual") {
              const deck = resolveDeckFromTool(parsedArgs);
              cmd = { action: "present", deck, stepIndex: 0 };
              toolReply = {
                status: "presented_on_screen",
                title: deck.title,
                total_steps: deck.steps.length,
                steps: deck.steps.map((s, i) => `${i}: ${s.title}`),
              };
            } else if (c.name === "highlight_step") {
              const stepIndex = Number(parsedArgs.step_index ?? 0);
              const callout = typeof parsedArgs.callout === "string" ? parsedArgs.callout : undefined;
              cmd = { action: "step", stepIndex, callout };
              toolReply = { status: "highlighted", step_index: stepIndex };
            } else if (c.name === "close_visual") {
              cmd = { action: "close" };
              toolReply = { status: "closed" };
            } else if (c.name === "launch_cbt") {
              const topic = typeof parsedArgs.topic === "string" ? parsedArgs.topic : ctx.mission?.title || "Tech Foundations";
              const missionId = typeof parsedArgs.mission_id === "string" ? parsedArgs.mission_id : ctx.mission?.missionId;
              cmd = { action: "cbt", topic, missionId };
              toolReply = { status: "launching_cbt_page", topic, questions: 10 };
            }

            if (cmd) {
              controller.enqueue(encoder.encode(`[[VERSE_STAGE_JSON]]${JSON.stringify(cmd)}[[/VERSE_STAGE_JSON]]\n`));
            }
            toolResultMsgs.push({
              role: "tool",
              tool_call_id: c.id,
              content: JSON.stringify(toolReply),
            });
          }

          // Stream VERSE's narration pointing at the visual it just opened/highlighted
          await streamOpenAI([...chatMessages, assistantToolMsg, ...toolResultMsgs], false, controller);
        }
      } catch (e) {
        console.error("chat stream error", e);
        controller.enqueue(encoder.encode("\n[VERSE lost the thread for a second — try again.]"));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
