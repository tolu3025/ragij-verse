"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { VerseOrb } from "@/components/VerseOrb";
import { VerseCompanion } from "@/components/VerseCompanion";
import { GameIcon } from "@/components/GameIcon";
import { renderBackticks } from "@/components/tasks/types";
import type { CbtExam } from "@/lib/cbtBank";
import { addMemory, buildProgressSnapshot, loadState, logActivity, updateState, useVerseState } from "@/lib/store";
import { track } from "@/lib/events";

const LETTERS = ["A", "B", "C", "D"];
const EXAM_SECONDS = 5 * 60; // 5-minute gentle countdown

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function CbtArenaInner() {
  const router = useRouter();
  const params = useSearchParams();
  const topicParam = params.get("topic") || "";
  const missionIdParam = params.get("missionId") || "";
  const [s] = useVerseState();

  const [exam, setExam] = useState<CbtExam | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(EXAM_SECONDS);
  const [reviewFilter, setReviewFilter] = useState<"all" | "missed">("all");
  const [ask, setAsk] = useState<{ nonce: number; text: string } | null>(null);
  const fetchedKeyRef = useRef<string | null>(null);

  const loadExam = useCallback(async (topic: string, missionId: string) => {
    setLoading(true);
    setSubmitted(false);
    setAnswers({});
    setIndex(0);
    setEarnedXp(0);
    setSecondsLeft(EXAM_SECONDS);
    setReviewFilter("all");
    try {
      const cur = loadState();
      const res = await fetch("/api/verse/cbt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          missionId,
          profile: cur.profile,
          progress: buildProgressSnapshot(cur),
        }),
      });
      const data = (await res.json()) as CbtExam;
      setExam(data);
    } catch {
      setExam(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (s === null) return;
    if (!s.profile) {
      router.replace("/quiz");
      return;
    }
    const key = `${topicParam}|${missionIdParam}`;
    if (fetchedKeyRef.current === key) return;
    fetchedKeyRef.current = key;
    void loadExam(topicParam, missionIdParam);
  }, [s, router, topicParam, missionIdParam, loadExam]);

  const submitExam = useCallback(() => {
    if (!exam || submitted) return;
    setSubmitted(true);
    const correct = exam.questions.filter((q) => answers[q.id] === q.correctIndex).length;
    const total = exam.questions.length;
    const pct = Math.round((correct / total) * 100);
    const bonus = pct >= 80 ? 50 : 0;
    const xp = correct * 10 + bonus;
    setEarnedXp(xp);

    if (xp > 0) {
      updateState((st) => {
        st.xp += xp;
      });
    }
    logActivity({
      kind: correct >= 7 ? "task_passed" : "task_failed",
      missionId: exam.missionId,
      detail: `Scored ${correct}/${total} (${pct}%) on CBT "${exam.title}" (+${xp} XP)`,
    });
    track("mission_run", { cbt: true, topic: exam.topic, score: correct, total, pct });

    const missed = exam.questions.filter((q) => answers[q.id] !== q.correctIndex).map((q) => q.prompt.slice(0, 80));
    fetch("/api/verse/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        missionTitle: exam.title,
        event: `Scored ${correct}/${total} (${pct}%) on a 10-question CBT on "${exam.topic}".${
          missed.length ? ` Missed topics: ${missed.slice(0, 3).join("; ")}` : " Perfect score!"
        }`,
      }),
    })
      .then((r) => r.json())
      .then((d) => d.summary && addMemory(d.summary))
      .catch(() => {});
  }, [exam, submitted, answers]);

  // Countdown timer
  useEffect(() => {
    if (!exam || loading || submitted) return;
    const id = setInterval(() => {
      setSecondsLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [exam, loading, submitted]);

  // Auto-submit if timer hits 0
  useEffect(() => {
    if (secondsLeft === 0 && exam && !submitted && !loading) {
      submitExam();
    }
  }, [secondsLeft, exam, submitted, loading, submitExam]);

  // Keyboard shortcuts during CBT (A-D / 1-4 / T / F / arrows)
  useEffect(() => {
    if (!exam || submitted || loading) return;
    const q = exam.questions[index];
    if (!q) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowRight" && index < exam.questions.length - 1) setIndex((i) => i + 1);
      else if (e.key === "ArrowLeft" && index > 0) setIndex((i) => i - 1);
      else if (q.type === "tf" && (k === "t" || k === "1")) setAnswers((a) => ({ ...a, [q.id]: 0 }));
      else if (q.type === "tf" && (k === "f" || k === "2")) setAnswers((a) => ({ ...a, [q.id]: 1 }));
      else if (q.type === "mcq") {
        const letterIdx = LETTERS.findIndex((l) => l.toLowerCase() === k);
        const numIdx = Number(k) - 1;
        const pick = letterIdx >= 0 ? letterIdx : numIdx;
        if (pick >= 0 && pick < q.options.length) {
          setAnswers((a) => ({ ...a, [q.id]: pick }));
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exam, index, submitted, loading]);

  if (!s || !s.profile) return null;

  const backHref = missionIdParam ? `/mission/${missionIdParam}` : "/verse";
  const answeredCount = exam ? exam.questions.filter((q) => answers[q.id] !== undefined).length : 0;
  const currentQ = exam?.questions[index] ?? null;

  const correctCount = exam ? exam.questions.filter((q) => answers[q.id] === q.correctIndex).length : 0;
  const pct = exam ? Math.round((correctCount / exam.questions.length) * 100) : 0;
  const missedQs = exam ? exam.questions.filter((q) => answers[q.id] !== q.correctIndex) : [];
  const reviewList = exam ? (reviewFilter === "missed" ? missedQs : exam.questions) : [];

  return (
    <PathTheme>
      <div className="shell mission-shell">
        <TopBar />

        <main className="mission-one-screen">
          {loading ? (
            <section className="card cbt-loading">
              <VerseOrb state="thinking" size={76} />
              <div className="eyebrow" style={{ color: "var(--amber)", marginTop: 14 }}>
                VERSE CBT ARENA
              </div>
              <h1 className="h2" style={{ margin: "6px 0" }}>
                Building your 10-question CBT…
              </h1>
              <p className="muted" style={{ margin: 0 }}>
                Mixing Multiple Choice and True/False questions tailored to {topicParam || "your path"}.
              </p>
            </section>
          ) : !exam || !currentQ ? (
            <section className="card cbt-loading">
              <h1 className="h2">Couldn’t load CBT</h1>
              <button className="btn path sm" onClick={() => void loadExam(topicParam, missionIdParam)}>
                Try again
              </button>
            </section>
          ) : !submitted ? (
            <>
              {/* Compact CBT Header Bar */}
              <div className="mission-bar">
                <div className="mission-bar-left">
                  <Link href={backHref} className="back-pill" title="Exit CBT">
                    <GameIcon name="fa-arrow-left" />
                  </Link>
                  <div style={{ minWidth: 0 }}>
                    <div className="mission-bar-title">
                      <GameIcon name="fa-clipboard-check" color="var(--sky)" glow />
                      <h1>{exam.title}</h1>
                    </div>
                    <div className="mission-bar-meta">
                      <span>10 QUESTIONS</span>
                      <span>·</span>
                      <span>MCQ + TRUE/FALSE</span>
                      <span>·</span>
                      <span>Answered {answeredCount}/10</span>
                    </div>
                  </div>
                </div>
                <div className="mission-bar-actions" style={{ alignItems: "center" }}>
                  <span className={`tag ${secondsLeft < 60 ? "amber" : ""}`}><GameIcon name="fa-stopwatch" /> {formatTime(secondsLeft)}</span>
                  <button
                    type="button"
                    className="btn path sm"
                    onClick={() => {
                      if (answeredCount < exam.questions.length) {
                        if (!confirm(`You answered ${answeredCount} of ${exam.questions.length} questions. Submit anyway?`)) return;
                      }
                      submitExam();
                    }}
                  >
                    Submit CBT
                  </button>
                </div>
              </div>

              {/* 1..10 Question Navigator Strip */}
              <nav className="cbt-nav" aria-label="Question navigator">
                {exam.questions.map((q, i) => {
                  const isAnswered = answers[q.id] !== undefined;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className={`cbt-num ${i === index ? "active" : ""} ${isAnswered ? "answered" : ""}`}
                      onClick={() => setIndex(i)}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </nav>

              {/* Active Question Stage */}
              <section className="card task-stage">
                <div className="task-prompt-row">
                  <span className="phase-pill" style={{ color: currentQ.type === "tf" ? "var(--sky)" : "var(--amber)" }}>
                    Q{index + 1} · {currentQ.type === "tf" ? "TRUE / FALSE" : "MULTIPLE CHOICE"}
                  </span>
                  <p className="task-prompt" style={{ fontSize: 18, fontWeight: 500 }}>
                    {renderBackticks(currentQ.prompt)}
                  </p>
                </div>

                <div className={`options ${currentQ.type === "tf" ? "cbt-tf-grid" : ""}`}>
                  {currentQ.options.map((opt, optIdx) => {
                    const chosen = answers[currentQ.id] === optIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        className={`option ${chosen ? "selected" : ""}`}
                        onClick={() => setAnswers((a) => ({ ...a, [currentQ.id]: optIdx }))}
                      >
                        <kbd>{currentQ.type === "tf" ? (optIdx === 0 ? "T" : "F") : LETTERS[optIdx]}</kbd>
                        <span>{renderBackticks(opt)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="step-footer">
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={index === 0}
                    onClick={() => setIndex((i) => i - 1)}
                  >
                    <GameIcon name="fa-arrow-left" /> Previous
                  </button>
                  <span className="muted mono" style={{ fontSize: 12 }}>
                    Keys: {currentQ.type === "tf" ? "T / F" : "A–D"} · <GameIcon name="fa-arrow-left" /> /{" "}
                    <GameIcon name="fa-arrow-right" />
                  </span>
                  {index < exam.questions.length - 1 ? (
                    <button type="button" className="btn path sm" onClick={() => setIndex((i) => i + 1)}>
                      Next <GameIcon name="fa-arrow-right" />
                    </button>
                  ) : (
                    <button type="button" className="btn path sm" onClick={submitExam}>
                      Finish &amp; Grade ✓
                    </button>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* Graded CBT Results & Review */
            <section className="card" style={{ display: "grid", gap: 18 }}>
              <div className="cbt-score-head">
                <div>
                  <div className="eyebrow" style={{ color: pct >= 70 ? "var(--mint)" : "var(--amber)" }}>
                    CBT COMPLETE · {exam.topic.toUpperCase()}
                  </div>
                  <h1 className="h2" style={{ margin: "6px 0 4px" }}>
                    You scored {correctCount} / {exam.questions.length} ({pct}%)
                  </h1>
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    {pct >= 80
                      ? "Strong mastery! Bonus +50 XP unlocked."
                      : pct >= 50
                      ? "Solid progress — review the missed ones below or debrief with VERSE."
                      : "Good warm-up — let VERSE walk you through the tricky concepts visually."}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="xp-burst" style={{ fontSize: 40 }}>
                    +{earnedXp} XP
                  </div>
                  <span className="muted mono" style={{ fontSize: 12 }}>
                    saved to profile
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className={`filter-pill ${reviewFilter === "all" ? "on" : ""}`}
                    onClick={() => setReviewFilter("all")}
                  >
                    All 10 questions
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${reviewFilter === "missed" ? "on" : ""}`}
                    onClick={() => setReviewFilter("missed")}
                  >
                    Missed only ({missedQs.length})
                  </button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {missedQs.length > 0 && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        setAsk({
                          nonce: Date.now(),
                          text: `I just scored ${correctCount}/10 on the "${exam.topic}" CBT. Help me understand the ${missedQs.length} question(s) I missed — especially: "${missedQs[0].prompt}".`,
                        })
                      }
                    >
                      <GameIcon name="fa-microphone" color="var(--violet)" /> Debrief with VERSE
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn path sm"
                    onClick={() => void loadExam(topicParam, missionIdParam)}
                  >
                    <GameIcon name="fa-rotate-right" /> New 10-Question CBT
                  </button>
                  <Link href={backHref} className="btn ghost sm">
                    Back
                  </Link>
                </div>
              </div>

              <div className="cbt-review-list">
                {reviewList.map((q) => {
                  const userPick = answers[q.id];
                  const ok = userPick === q.correctIndex;
                  return (
                    <div key={q.id} className={`cbt-review-item ${ok ? "ok" : "bad"}`}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                        <b>{renderBackticks(q.prompt)}</b>
                        <span className="mono" style={{ color: ok ? "var(--mint)" : "var(--rose)", flex: "none" }}>
                          {ok ? "✓ Correct" : "✕ Missed"}
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                        Your answer:{" "}
                        <b style={{ color: ok ? "var(--mint)" : "var(--rose)" }}>
                          {userPick !== undefined ? q.options[userPick] : "(Unanswered)"}
                        </b>
                        {!ok && (
                          <>
                            {" · "}Correct: <b style={{ color: "var(--mint)" }}>{q.options[q.correctIndex]}</b>
                          </>
                        )}
                      </div>
                      {q.explanation && (
                        <div style={{ fontSize: 13, color: "#d6d3cc", marginTop: 6 }}>{renderBackticks(q.explanation)}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        <VerseCompanion
          ask={ask}
          title="CBT mode · tap mic if stuck after"
          quickPrompts={[
            `Show me "${exam?.topic ?? "this concept"}" visually`,
            "Explain the ones I missed",
          ]}
        />
      </div>
    </PathTheme>
  );
}

export default function CbtPage() {
  return (
    <Suspense fallback={null}>
      <CbtArenaInner />
    </Suspense>
  );
}
