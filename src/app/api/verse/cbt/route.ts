import { NextRequest, NextResponse } from "next/server";
import { authHeaders, fetchOpenAI, hasKey, OPENAI_BASE, TEXT_MODEL } from "@/lib/server/openai";
import { fallbackCbt, type CbtExam, type CbtQuestion } from "@/lib/cbtBank";
import { missionById } from "@/lib/missions";
import { readContext } from "@/lib/server/context";

export const runtime = "nodejs";

/**
 * Generates a fresh 10-question CBT exam (mix of Multiple Choice + True/False)
 * tailored to the requested topic, mission, and learner profile.
 * Falls back cleanly to the curated bank if offline or if OpenAI hiccups.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ctx = readContext(body);
  const missionId = typeof body.missionId === "string" ? body.missionId.trim() : "";
  const mission = missionId ? missionById(missionId) : undefined;
  const topic =
    (typeof body.topic === "string" && body.topic.trim()) ||
    (mission ? `${mission.title} (${mission.core_concepts.join(", ")})` : "") ||
    (ctx.profile ? `${ctx.profile.path} technology foundations` : "Technology Foundations");

  if (!hasKey()) {
    return NextResponse.json(fallbackCbt(topic, missionId || undefined));
  }

  const levelHint =
    ctx.profile?.experience === "none"
      ? "beginner-friendly, clear everyday language"
      : ctx.profile?.experience === "regular"
      ? "solid intermediate-to-advanced practical scenarios"
      : "practical, scenario-based (beginner to intermediate)";

  const systemPrompt = `You are VERSE's CBT (Computer-Based Test) exam author for RAGIH.
Return ONLY valid JSON matching this exact schema:
{
  "title": "Short punchy CBT title",
  "questions": [
    {
      "id": "q1",
      "type": "mcq" | "tf",
      "prompt": "Clear scenario or concept question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Crisp 1-sentence explanation of why the answer is right."
    }
  ]
}
Rules:
- Generate EXACTLY 10 questions: 6 or 7 "mcq" (4 distinct options) and 3 or 4 "tf" (options MUST be exactly ["True", "False"]).
- Keep questions practical, sharp, and grounded in real-world engineering (Nigerian/campus tech examples where natural).
- Difficulty: ${levelHint}.
- Vary correctIndex across 0, 1, 2, 3 so answers aren't all option A.
- Never include markdown code fences around the JSON.`;

  try {
    const res = await fetchOpenAI(`${OPENAI_BASE}/chat/completions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        model: TEXT_MODEL,
        temperature: 0.7,
        max_tokens: 2200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Create a 10-question CBT exam on: "${topic}".${
              mission ? ` Mission story context: ${mission.story_context}` : ""
            }`,
          },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json(fallbackCbt(topic, missionId || undefined));
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content;
    const parsed = JSON.parse(raw || "{}") as { title?: string; questions?: unknown[] };
    const list = Array.isArray(parsed.questions) ? parsed.questions : [];

    const valid: CbtQuestion[] = list
      .slice(0, 10)
      .map((item, idx) => {
        const q = (item ?? {}) as Record<string, unknown>;
        const type: "mcq" | "tf" = q.type === "tf" ? "tf" : "mcq";
        const opts =
          type === "tf"
            ? ["True", "False"]
            : Array.isArray(q.options) && q.options.length >= 2
            ? q.options.slice(0, 4).map(String)
            : ["Option A", "Option B", "Option C", "Option D"];
        const ci = Number(q.correctIndex);
        const correctIndex = Number.isInteger(ci) && ci >= 0 && ci < opts.length ? ci : 0;
        return {
          id: typeof q.id === "string" && q.id ? q.id : `q${idx + 1}`,
          type,
          prompt: String(q.prompt || `Question ${idx + 1}`),
          options: opts,
          correctIndex,
          explanation: String(q.explanation || ""),
        };
      })
      .filter((q) => q.prompt.length > 5);

    if (valid.length < 10) {
      return NextResponse.json(fallbackCbt(topic, missionId || undefined));
    }

    const exam: CbtExam = {
      title: parsed.title?.trim() || `${topic} — CBT`,
      topic,
      missionId: missionId || undefined,
      questions: valid,
    };
    return NextResponse.json(exam);
  } catch (e) {
    console.error("CBT generation error:", e);
    return NextResponse.json(fallbackCbt(topic, missionId || undefined));
  }
}
