import { NextRequest, NextResponse } from "next/server";
import { authHeaders, hasKey, OPENAI_BASE, TEXT_MODEL } from "@/lib/server/openai";
import { MEMORY_PROMPT } from "@/lib/persona";

export const runtime = "nodejs";

/**
 * VERSE memory (proposal §18): turns a session transcript into a short private
 * note that is fed back into future sessions for continuity.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const transcript: { role: string; text: string }[] = Array.isArray(body.transcript) ? body.transcript.slice(-40) : [];
  const missionTitle: string | undefined = body.missionTitle;
  if (!transcript.length && !body.event) return NextResponse.json({ summary: null });

  const lines = transcript
    .map((t) => `${t.role === "verse" ? "VERSE" : "Learner"}: ${String(t.text).slice(0, 500)}`)
    .join("\n");
  const event = body.event ? `\nSession event: ${String(body.event).slice(0, 300)}` : "";

  if (!hasKey()) {
    const fallback = body.event ? String(body.event).slice(0, 200) : missionTitle ? `Worked on ${missionTitle}.` : null;
    return NextResponse.json({ summary: fallback });
  }

  try {
    const res = await fetch(`${OPENAI_BASE}/chat/completions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        model: TEXT_MODEL,
        temperature: 0.3,
        max_tokens: 120,
        messages: [
          { role: "system", content: MEMORY_PROMPT },
          {
            role: "user",
            content: `${missionTitle ? `Mission: ${missionTitle}\n` : ""}${event}\nTranscript:\n${lines || "(no conversation)"}`,
          },
        ],
      }),
    });
    if (!res.ok) return NextResponse.json({ summary: null });
    const data = await res.json();
    const summary = data.choices?.[0]?.message?.content?.trim() || null;
    return NextResponse.json({ summary });
  } catch (e) {
    console.error("memory error", e);
    return NextResponse.json({ summary: null });
  }
}
