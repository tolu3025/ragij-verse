"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { runPythonSubset, type PyVal } from "@/lib/pyEval";
import { loadState, updateState } from "@/lib/store";
import type { CheckSummary, TaskStageProps } from "./types";

/**
 * Interactive Code Fill & Code Sandbox tasks:
 *  - Python tasks: TSK-SWE-001-B, TSK-SWE-001-C, TSK-SWE-002-B, TSK-SWE-002-C
 *  - HTML/CSS Digital Identity Card: TSK-WEB-001-B, TSK-WEB-001-C
 */
export function CodeTask({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const isWeb = task.mission_id === "MSN-WEB-001";
  const isCss = task.task_id === "TSK-WEB-001-C";
  const [code, setCode] = useState(task.starter_code ?? "");
  const [pyEnv, setPyEnv] = useState<Record<string, PyVal>>({});
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<{ label: string; pass: boolean }[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const codeRef = useRef(code);

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  useEffect(() => {
    const saved = loadState().drafts[task.task_id];
    setCode(saved ?? task.starter_code ?? "");
    setLogs([]);
    setError(null);
    setChecks([]);
    setFeedback(completed ? { ok: true, text: task.success_feedback } : null);
  }, [task.task_id, task.starter_code, completed, task.success_feedback]);

  const onCodeChange = (next: string) => {
    setCode(next);
    updateState((s) => {
      s.drafts[task.task_id] = next;
    });
  };

  // Combine step B HTML + step C CSS for live Identity Card preview
  const buildCardHtml = useCallback(
    (curCode: string) => {
      const s = loadState();
      const htmlPart = isCss
        ? s.drafts["TSK-WEB-001-B"] ||
          `<div class="card">\n  <h1>${s.profile?.nickname || "RAGIH Creator"}</h1>\n  <p>Building what comes next on VERSE</p>\n  <button>Connect</button>\n</div>`
        : curCode;
      const cssPart = isCss
        ? curCode
        : `.card { background: #111827; color: white; padding: 20px; border-radius: 12px; font-family: system-ui, sans-serif; }`;
      return `<!doctype html><html><head><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a12;font-family:system-ui,sans-serif;padding:20px;box-sizing:border-box;}.card{max-width:340px;width:100%;}.card h1{margin:0 0 8px;font-size:26px;}.card p{margin:0 0 14px;opacity:.85;}.card button{border:0;padding:10px 18px;border-radius:999px;background:#ffb547;color:#07070d;font-weight:700;}\n${cssPart}</style></head><body>${htmlPart}</body></html>`;
    },
    [isCss]
  );

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const cur = codeRef.current;

    if (isWeb) {
      if (task.task_id === "TSK-WEB-001-B") {
        const h1 = cur.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/___/g, "").trim() ?? "";
        const p = cur.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1]?.replace(/___/g, "").trim() ?? "";
        const results = [
          { label: "Non-empty <h1> heading (your name)", pass: h1.length > 0 },
          { label: "Non-empty <p> bio / focus area", pass: p.length > 0 },
        ];
        const pass = results.every((r) => r.pass);
        setChecks(results);
        setError(null);
        const summary: CheckSummary = { results, error: pass ? null : "Replace both ___ placeholders inside <h1> and <p>.", logs: [] };
        onSnapshot(cur, summary);
        if (pass) {
          setFeedback({ ok: true, text: task.success_feedback });
          onComplete();
        } else {
          setFeedback({ ok: false, text: "Put your name between <h1>...</h1> and your focus area between <p>...</p>." });
        }
        return summary;
      }

      // TSK-WEB-001-C CSS Box Model check
      const hasPadding = /padding\s*:\s*[^;}\n]+/i.test(cur);
      const hasRadius = /border-radius\s*:\s*[^;}\n]+/i.test(cur);
      const results = [
        { label: "Adds CSS padding inside .card", pass: hasPadding },
        { label: "Adds CSS border-radius to round .card corners", pass: hasRadius },
      ];
      const pass = results.every((r) => r.pass);
      setChecks(results);
      setError(null);
      const summary: CheckSummary = { results, error: pass ? null : "Add both `padding` and `border-radius` inside `.card { ... }`.", logs: [] };
      onSnapshot(cur, summary);
      if (pass) {
        setFeedback({ ok: true, text: task.success_feedback });
        onComplete({
          id: mission.project_unlock_id,
          missionId: mission.mission_id,
          title: "My Digital Identity Card",
          track: mission.track,
          badge: mission.badge_unlocked,
          kind: "html",
          html: buildCardHtml(cur),
          summary: "Live HTML & CSS creator profile card built in Mission MSN-WEB-001.",
        });
      } else {
        setFeedback({ ok: false, text: "Add `padding: 24px;` and `border-radius: 16px;` inside `.card { ... }`." });
      }
      return summary;
    }

    // Python subset evaluation
    const res = runPythonSubset(cur);
    setPyEnv(res.env);
    setLogs(res.logs);
    setError(res.error);

    let results: { label: string; pass: boolean }[] = [];
    if (task.task_id === "TSK-SWE-001-B") {
      results = [
        { label: "destination == 'Main Library'", pass: res.env.destination === "Main Library" },
        { label: "speed == 5", pass: res.env.speed === 5 },
      ];
    } else if (task.task_id === "TSK-SWE-001-C") {
      // Also test with battery = 80 to confirm it's an actual conditional, not hardcoded!
      const highBatt = runPythonSubset(cur.replace(/battery\s*=\s*\d+/, "battery = 80"));
      results = [
        { label: "When battery is 10 (< 15), destination becomes 'Charging Dock'", pass: res.env.destination === "Charging Dock" },
        { label: "When battery is healthy (80), destination stays 'Main Library'", pass: !highBatt.error && highBatt.env.destination === "Main Library" },
      ];
    } else if (task.task_id === "TSK-SWE-002-B") {
      const lowCars = runPythonSubset(cur.replace(/cars_waiting\s*=\s*\d+/, "cars_waiting = 2"));
      results = [
        { label: "With 5 cars waiting, signal switches to 'GREEN'", pass: res.env.signal === "GREEN" },
        { label: "With 2 cars waiting, signal stays 'RED'", pass: !lowCars.error && lowCars.env.signal === "RED" },
      ];
    } else if (task.task_id === "TSK-SWE-002-C") {
      const noAmb = runPythonSubset(cur.replace(/ambulance_detected\s*=\s*True/, "ambulance_detected = False"));
      results = [
        { label: "When ambulance_detected is True, signal is forced 'GREEN'", pass: res.env.signal === "GREEN" },
        { label: "Uses a real condition on ambulance_detected", pass: !noAmb.error && (noAmb.env.signal !== "GREEN" || /ambulance_detected/.test(cur)) },
      ];
    }

    const pass = !res.error && results.length > 0 && results.every((r) => r.pass);
    setChecks(results);
    const summary: CheckSummary = { results, error: res.error, logs: res.logs };
    onSnapshot(cur, summary);

    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      if (task.step_number === 3) {
        onComplete({
          id: mission.project_unlock_id,
          missionId: mission.mission_id,
          title: mission.title,
          track: mission.track,
          badge: mission.badge_unlocked,
          kind: "blueprint",
          summary: task.success_feedback,
          specs: [
            ...mission.core_concepts.map((c) => `Concept: ${c}`),
            `Final code verified (${Object.entries(res.env)
              .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
              .join(", ")})`,
          ],
        });
      } else {
        onComplete();
      }
    } else if (!res.error) {
      setFeedback({ ok: false, text: "Run finished, but one or more checks didn't pass yet. Check the red items below!" });
    }
    return summary;
  }, [isWeb, task, mission, buildCardHtml, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(code);
  }, [evaluate, registerChecker, onSnapshot, code]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void evaluate();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = code.slice(0, start) + "    " + code.slice(end);
      onCodeChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    }
  };

  const lineCount = Math.max(8, code.split("\n").length);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* Live Visual Preview */}
      {isWeb ? (
        <div className="sim-panel" style={{ padding: 12 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            LIVE DIGITAL IDENTITY CARD PREVIEW
          </div>
          <iframe className="preview-frame" style={{ height: 220 }} sandbox="allow-scripts" srcDoc={buildCardHtml(code)} title="Digital Identity Card preview" />
        </div>
      ) : task.mission_id === "MSN-SWE-001" ? (
        <div className="sim-panel">
          <div className="eyebrow">UNIT-04 LIVE MEMORY</div>
          <div className="telemetry-grid">
            <div className={`tele-box ${pyEnv.destination ? "ok" : ""}`}>
              <span>destination</span>
              <b>{pyEnv.destination ? String(pyEnv.destination) : "—"}</b>
            </div>
            <div className={`tele-box ${Number(pyEnv.speed) > 0 ? "ok" : ""}`}>
              <span>speed</span>
              <b>{pyEnv.speed !== undefined ? String(pyEnv.speed) : "—"}</b>
            </div>
            <div className={`tele-box ${pyEnv.battery !== undefined && Number(pyEnv.battery) < 15 ? "bad" : "ok"}`}>
              <span>battery</span>
              <b>{pyEnv.battery !== undefined ? `${pyEnv.battery}%` : "85%"}</b>
            </div>
          </div>
        </div>
      ) : (
        <div className="sim-panel">
          <div className="eyebrow">SMART INTERSECTION SIGNAL</div>
          <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
            <div className={`light-pill ${pyEnv.signal === "GREEN" ? "green" : pyEnv.signal === "RED" ? "red" : "unknown"}`}>
              ● SIGNAL: {pyEnv.signal ? String(pyEnv.signal) : "NOT RUN YET"}
            </div>
            {pyEnv.ambulance_detected === true && <span className="tag amber">🚑 AMBULANCE DETECTED</span>}
          </div>
        </div>
      )}

      {/* Editor */}
      <div className="card editor-card" style={{ marginTop: 0 }}>
        <div className="editor-bar">
          <span className="file">{isWeb ? (isCss ? "card.css" : "card.html") : `${task.task_id.toLowerCase()}.py`}</span>
          <button className="btn ghost sm" onClick={() => onCodeChange(task.starter_code ?? "")}>
            Reset
          </button>
          <button className="btn path sm" onClick={() => void evaluate()}>
            ▶ Run &amp; Check
          </button>
        </div>
        <div className="editor">
          <div className="gutter" aria-hidden>
            {Array.from({ length: lineCount }, (_, i) => i + 1).join("\n")}
          </div>
          <textarea
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={lineCount}
            style={{ minHeight: 190 }}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        {(error || logs.length > 0) && (
          <div className="console">
            {logs.map((l, i) => (
              <div key={i}>&gt; {l}</div>
            ))}
            {error && <div className="e">✕ {error}</div>}
          </div>
        )}
        {checks.length > 0 && (
          <div className="results">
            {checks.map((c) => (
              <div key={c.label} className={`result ${c.pass ? "pass" : "fail"}`}>
                <i>{c.pass ? "✓" : "✕"}</i>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        )}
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
