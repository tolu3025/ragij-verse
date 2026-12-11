"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { VerseOrb } from "@/components/VerseOrb";
import { GameIcon } from "@/components/GameIcon";
import { PATHS, QUIZ, scoreQuiz, type QuizOutcome } from "@/lib/quiz";
import { firstMissionForPath } from "@/lib/missions";
import { recordVisit, updateState } from "@/lib/store";
import { track } from "@/lib/events";
import type { PathId } from "@/lib/types";

type Stage = "questions" | "name" | "blocked" | "reveal";

export default function QuizPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [stage, setStage] = useState<Stage>("questions");
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);
  const [nickname, setNickname] = useState("");

  useEffect(() => {
    track("quiz_started");
  }, []);

  const choose = useCallback(
    (optionIdx: number) => {
      const next = [...answers];
      next[step] = optionIdx;
      setAnswers(next);

      // Immediate age gate on question 0
      if (step === 0 && QUIZ[0].options[optionIdx]?.value === "under13") {
        track("quiz_blocked_under13");
        setStage("blocked");
        return;
      }

      if (step + 1 < QUIZ.length) {
        setStep(step + 1);
      } else {
        setOutcome(scoreQuiz(next));
        setStage("name");
      }
    },
    [answers, step]
  );

  // Number-key shortcuts (1..5) while answering questions
  useEffect(() => {
    if (stage !== "questions") return;
    const onKey = (e: KeyboardEvent) => {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < QUIZ[step].options.length) choose(idx);
      if (e.key === "Backspace" && step > 0) setStep((s) => s - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, step, choose]);

  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcome || !outcome.ageBand) return;
    const clean = nickname.trim().slice(0, 24) || "Explorer";
    const learnerId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `l_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    updateState((s) => {
      s.profile = {
        learnerId: s.profile?.learnerId ?? learnerId,
        nickname: clean,
        ageBand: outcome.ageBand!,
        path: outcome.path,
        pathScores: outcome.scores,
        goal: outcome.goal,
        experience: outcome.experience,
        createdAt: s.profile?.createdAt ?? new Date().toISOString(),
      };
    });
    recordVisit();
    track("quiz_completed", { path: outcome.path, ageBand: outcome.ageBand, goal: outcome.goal, experience: outcome.experience });
    setStage("reveal");
  };

  const q = QUIZ[step];
  const pathInfo = outcome ? PATHS[outcome.path] : null;
  const maxScore = outcome ? Math.max(1, ...Object.values(outcome.scores)) : 1;

  return (
    <div className="shell">
      <TopBar />

      {stage === "questions" && (
        <main className="quiz">
          <div className="quiz-progress" aria-label={`Question ${step + 1} of ${QUIZ.length}`}>
            {QUIZ.map((item, i) => (
              <i key={item.id} className={i <= step ? "on" : ""} />
            ))}
          </div>

          <div className="verse-says">
            <VerseOrb state="listening" size={44} />
            <div>
              <div className="eyebrow">
                QUESTION {step + 1} OF {QUIZ.length}
              </div>
              <h1 className="h2">{q.prompt}</h1>
              {q.aside && <p>{q.aside}</p>}
            </div>
          </div>

          <div className="options">
            {q.options.map((opt, i) => (
              <button key={opt.label} className="option" onClick={() => choose(i)}>
                <kbd>{i + 1}</kbd>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          {step > 0 && (
            <div style={{ marginTop: 18 }}>
              <button className="btn ghost sm" onClick={() => setStep((s) => s - 1)}>
                <GameIcon name="fa-arrow-left" /> Back
              </button>
            </div>
          )}
        </main>
      )}

      {stage === "blocked" && (
        <main className="reveal">
          <VerseOrb state="idle" size={88} />
          <h1 className="h2" style={{ marginTop: 22 }}>
            VERSE Kids is coming soon
          </h1>
          <p className="lead" style={{ margin: "12px auto" }}>
            This early prototype is built for teens (13+) and adults. We’re building a dedicated, parent-managed VERSE
            space with visual games and stronger privacy controls for younger explorers.
          </p>
          <div style={{ marginTop: 26 }}>
            <Link href="/" className="btn ghost">
              <GameIcon name="fa-arrow-left" /> Back home
            </Link>
          </div>
        </main>
      )}

      {stage === "name" && (
        <main className="quiz">
          <div className="verse-says">
            <VerseOrb state="thinking" size={52} />
            <div>
              <div className="eyebrow">ONE LAST THING</div>
              <h1 className="h2">What should I call you?</h1>
              <p>A first name or nickname is plenty. No email or phone number needed.</p>
            </div>
          </div>
          <form onSubmit={finish} style={{ display: "grid", gap: 16 }}>
            <input
              className="input"
              autoFocus
              maxLength={24}
              placeholder="e.g. Tolu, Ada, Kola..."
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <div>
              <button type="submit" className="btn">
                See my result <GameIcon name="fa-arrow-right" />
              </button>
            </div>
          </form>
        </main>
      )}

      {stage === "reveal" && outcome && pathInfo && (
        <main className="reveal" style={{ ["--path" as string]: pathInfo.color } as React.CSSProperties}>
          <div style={{ display: "grid", placeItems: "center", marginBottom: 14 }}>
            <VerseOrb state="speaking" size={84} />
          </div>
          <div className="eyebrow">POTENTIAL PATH DISCOVERED</div>
          <div className="path-badge" style={{ marginTop: 14, display: "grid", placeItems: "center" }}>
            <GameIcon name={pathInfo.icon} color={pathInfo.color} badge size={72} />
          </div>
          <h1 className="h1" style={{ color: pathInfo.color, fontSize: "clamp(34px, 5vw, 56px)" }}>
            {pathInfo.name}
          </h1>
          <div className="mono muted" style={{ fontSize: 14 }}>
            {pathInfo.field}
          </div>

          <div className="card" style={{ marginTop: 24, textAlign: "left" }}>
            <div className="eyebrow" style={{ color: "var(--amber)" }}>
              VERSE SAYS
            </div>
            <p style={{ fontSize: 19, lineHeight: 1.5, margin: "8px 0 0" }}>“{pathInfo.reveal}”</p>
          </div>

          <div className="bars">
            {(["builder", "creative", "guardian", "pattern"] as PathId[]).map((pid) => {
              const p = PATHS[pid];
              const score = outcome.scores[pid];
              return (
                <div className="bar-row" key={pid}>
                  <span>
                    <GameIcon name={p.icon} color={p.color} /> {p.name.replace("The ", "")}
                  </span>
                  <span className="track">
                    <i style={{ width: `${Math.round((score / maxScore) * 100)}%`, background: p.color }} />
                  </span>
                  <span className="mono">{score}</span>
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 28 }}>
            {(() => {
              const starter = firstMissionForPath(outcome.path, outcome.ageBand ?? "18-24");
              return (
                <button className="btn path" onClick={() => router.push(`/mission/${starter.mission_id}`)}>
                  Start First Mission: {starter.title}
                </button>
              );
            })()}
            <button className="btn ghost" onClick={() => router.push("/verse")}>
              Explore all tracks first
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
