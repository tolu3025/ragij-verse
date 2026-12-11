"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GameIcon } from "@/components/GameIcon";
import { renderBackticks, type CheckSummary, type TaskStageProps } from "./types";

/**
 * Click-to-pair interactive matching board (TSK-WEB-001-A, TSK-SYS-003-B).
 */
export function MatchingTask({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const answerMap = useMemo(
    () => (typeof task.correct_answer === "object" && !Array.isArray(task.correct_answer) ? task.correct_answer : {}),
    [task.correct_answer]
  );
  const leftKeys = useMemo(() => Object.keys(answerMap), [answerMap]);
  // Deterministic non-trivial shuffle of right-hand targets so pairs aren't aligned 1:1
  const rightValues = useMemo(() => {
    const vals = Object.values(answerMap);
    return vals.length > 1 ? [...vals.slice(1), vals[0]] : vals;
  }, [answerMap]);

  const [activeLeft, setActiveLeft] = useState<string | null>(leftKeys[0] ?? null);
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setPairs(completed ? { ...answerMap } : {});
    setActiveLeft(leftKeys[0] ?? null);
    setFeedback(completed ? { ok: true, text: task.success_feedback } : null);
  }, [task.task_id, completed, answerMap, leftKeys, task.success_feedback]);

  const assign = (rightVal: string) => {
    if (!activeLeft) return;
    setFeedback(null);
    setPairs((cur) => {
      const next = { ...cur };
      // Remove rightVal if previously assigned to another key
      for (const k of Object.keys(next)) {
        if (next[k] === rightVal) delete next[k];
      }
      next[activeLeft] = rightVal;
      const nextUnmatched = leftKeys.find((k) => !next[k]);
      setActiveLeft(nextUnmatched ?? null);
      return next;
    });
  };

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = leftKeys.map((k) => ({
      label: `${k} matched correctly`,
      pass: pairs[k] === answerMap[k],
    }));
    const allPass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: allPass ? null : "Some pairs don't match yet — click any left item to reassign it.",
      logs: [JSON.stringify(pairs)],
    };
    onSnapshot(`Pairs: ${JSON.stringify(pairs)}`, summary);
    if (allPass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: "Almost! One or more matches are swapped — tap a left item to change its match." });
    }
    return summary;
  }, [leftKeys, pairs, answerMap, onComplete, onSnapshot, task.success_feedback]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Pairs: ${JSON.stringify(pairs)}`);
  }, [evaluate, registerChecker, onSnapshot, pairs]);

  const pairColors = ["#ff9f43", "#5fc8ff", "#2ee6a6", "#ff5fa2"];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="muted" style={{ fontSize: 13 }}>
        Tap a component on the left, then tap its matching role on the right.
      </div>
      <div className="match-grid">
        <div style={{ display: "grid", gap: 10 }}>
          {leftKeys.map((k, idx) => {
            const paired = pairs[k];
            const isActive = activeLeft === k;
            const color = pairColors[idx % pairColors.length];
            return (
              <button
                key={k}
                type="button"
                className={`option ${isActive ? "selected" : ""}`}
                style={paired ? { borderColor: color } : undefined}
                onClick={() => setActiveLeft(k)}
              >
                <kbd style={paired ? { borderColor: color, color } : undefined}>{idx + 1}</kbd>
                <div>
                  <div className="mono" style={{ fontWeight: 600 }}>
                    {k}
                  </div>
                  {paired && (
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      <GameIcon name="fa-arrow-right" /> {paired}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          {rightValues.map((val) => {
            const ownerIdx = leftKeys.findIndex((k) => pairs[k] === val);
            const color = ownerIdx >= 0 ? pairColors[ownerIdx % pairColors.length] : undefined;
            return (
              <button
                key={val}
                type="button"
                className="option"
                style={color ? { borderColor: color, background: "var(--ink-3)" } : undefined}
                onClick={() => assign(val)}
              >
                <kbd style={color ? { borderColor: color, color } : undefined}>{ownerIdx >= 0 ? ownerIdx + 1 : "·"}</kbd>
                <span>{renderBackticks(val)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button className="btn path sm" onClick={() => void evaluate()} disabled={Object.keys(pairs).length < leftKeys.length}>
          Check matches
        </button>
        <button
          className="btn ghost sm"
          onClick={() => {
            setPairs({});
            setActiveLeft(leftKeys[0] ?? null);
            setFeedback(null);
          }}
        >
          Reset
        </button>
      </div>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}
