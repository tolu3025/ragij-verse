"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopBar, PathTheme } from "@/components/TopBar";
import { VerseCompanion } from "@/components/VerseCompanion";
import { GameIcon } from "@/components/GameIcon";
import { AnimatedBadge } from "@/components/AnimatedBadge";
import { TaskRenderer } from "@/components/tasks/TaskRenderer";
import { renderBackticks, type CheckSummary } from "@/components/tasks/types";
import { TRACKS, missionById, recommendedMissions } from "@/lib/missions";
import { addMemory, completeTask, logActivity, updateState, useVerseState } from "@/lib/store";
import { track } from "@/lib/events";
import type { MissionContext, Project } from "@/lib/types";

const PHASE_LABEL = {
  PLAY: "1 · PLAY",
  LEARN: "2 · LEARN",
  CREATE: "3 · CREATE",
} as const;

export default function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const mission = missionById(id);
  const [s] = useVerseState();

  const [stepIdx, setStepIdx] = useState(0);
  const [showHintBox, setShowHintBox] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [justCompletedMission, setJustCompletedMission] = useState(false);
  const [ask, setAsk] = useState<{ nonce: number; text: string } | null>(null);

  const workspaceRef = useRef("");
  const lastCheckRef = useRef<CheckSummary | null>(null);
  const checkerRef = useRef<(() => Promise<CheckSummary>) | null>(null);
  const initializedRef = useRef(false);

  // Redirect if not onboarded; jump to first incomplete step on load
  useEffect(() => {
    if (s === null) return;
    if (!s.profile) {
      router.replace("/quiz");
      return;
    }
    if (!mission || !mission.playable) return;
    if (!initializedRef.current) {
      initializedRef.current = true;
      const firstOpen = mission.tasks.findIndex((t) => !s.completedTasks[t.task_id]);
      setStepIdx(firstOpen >= 0 ? firstOpen : 0);
      track("mission_started", { missionId: mission.mission_id, track: mission.track });
    }
  }, [s, mission, router]);

  useEffect(() => {
    setShowHintBox(false);
    lastCheckRef.current = null;
  }, [stepIdx, id]);

  const activeTask = mission?.tasks[stepIdx] ?? null;

  const onSnapshot = useCallback(
    (workspace: string, check?: CheckSummary) => {
      workspaceRef.current = workspace;
      if (check) {
        lastCheckRef.current = check;
        const failed = !!check.error || check.results.some((r) => !r.pass);
        if (failed && mission && activeTask) {
          updateState((st) => {
            st.attempts[mission.mission_id] = (st.attempts[mission.mission_id] ?? 0) + 1;
          });
          logActivity({
            kind: "task_failed",
            missionId: mission.mission_id,
            taskId: activeTask.task_id,
            phase: activeTask.loop_phase,
            detail: `Hit a snag on ${activeTask.loop_phase} in "${mission.title}"${check.error ? ` (${check.error.slice(0, 80)})` : ""}`,
          });
        }
      }
    },
    [mission, activeTask]
  );

  const registerChecker = useCallback((fn: () => Promise<CheckSummary>) => {
    checkerRef.current = fn;
  }, []);

  const revealHint = useCallback(() => {
    if (!mission || !activeTask) return null;
    setShowHintBox(true);
    updateState((st) => {
      st.hintsUsed[mission.mission_id] = (st.hintsUsed[mission.mission_id] ?? 0) + 1;
    });
    logActivity({
      kind: "hint_used",
      missionId: mission.mission_id,
      taskId: activeTask.task_id,
      phase: activeTask.loop_phase,
      detail: `Asked for a hint on ${activeTask.loop_phase} in "${mission.title}"`,
    });
    track("mission_hint", { missionId: mission.mission_id, taskId: activeTask.task_id });
    return activeTask.verse_voice_hint;
  }, [mission, activeTask]);

  const handleTaskComplete = useCallback(
    (artifact?: Omit<Project, "at">) => {
      if (!mission || !activeTask) return;
      const { missionJustFinished } = completeTask(mission.mission_id, activeTask.task_id, activeTask.xp, artifact);
      track("mission_run", {
        missionId: mission.mission_id,
        taskId: activeTask.task_id,
        phase: activeTask.loop_phase,
        passed: true,
      });

      if (artifact) {
        track("project_saved", { missionId: mission.mission_id, projectId: artifact.id });
      }

      if (missionJustFinished) {
        setJustCompletedMission(true);
        track("mission_completed", {
          missionId: mission.mission_id,
          track: mission.track,
          badge: mission.badge_unlocked,
        });

        fetch("/api/verse/memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            missionTitle: mission.title,
            event: `Completed all 3 steps (PLAY → LEARN → CREATE) of "${mission.title}" (${mission.track}) and earned badge "${mission.badge_unlocked}".`,
          }),
        })
          .then((r) => r.json())
          .then((d) => d.summary && addMemory(d.summary))
          .catch(() => {});
      }
    },
    [mission, activeTask]
  );

  const getMission = useCallback((): MissionContext | null => {
    if (!mission || !activeTask) return null;
    return {
      missionId: mission.mission_id,
      title: mission.title,
      track: mission.track,
      concept: mission.core_concepts.join(", "),
      objective: activeTask.prompt,
      taskId: activeTask.task_id,
      stepNumber: activeTask.step_number,
      loopPhase: activeTask.loop_phase,
      taskPrompt: activeTask.prompt,
      voiceHint: activeTask.verse_voice_hint,
      code: workspaceRef.current,
      lastResults: lastCheckRef.current?.results,
      lastError: lastCheckRef.current?.error,
    };
  }, [mission, activeTask]);

  const tools = useMemo(
    () => ({
      getCode: () => workspaceRef.current || "(no input yet)",
      runChecks: async () => {
        if (!checkerRef.current) return { results: [], error: "No active checker", logs: [] };
        return checkerRef.current();
      },
      showHint: revealHint,
    }),
    [revealHint]
  );

  if (!mission || !mission.playable || !activeTask) {
    return (
      <div className="shell">
        <TopBar />
        <div className="card" style={{ marginTop: 40, textAlign: "center" }}>
          <h1 className="h2">{mission ? `${mission.title} is coming soon` : "Mission not found"}</h1>
          <p className="muted">Pick any of the 12 playable missions on your dashboard.</p>
          <Link href="/verse" className="btn sm" style={{ marginTop: 14 }}>
            <GameIcon name="fa-arrow-left" /> Back to VERSE
          </Link>
        </div>
      </div>
    );
  }

  if (!s || !s.profile) return null;

  const trackMeta = TRACKS[mission.track];
  const stepDone = !!s.completedTasks[activeTask.task_id];
  const isLastStep = stepIdx === mission.tasks.length - 1;
  const completedIds = new Set(Object.keys(s.completed));
  const nextRecommended = recommendedMissions(s.profile.path, s.profile.ageBand, completedIds).find(
    (m) => m.mission_id !== mission.mission_id && !completedIds.has(m.mission_id)
  );

  return (
    <PathTheme>
      <div className="shell mission-shell" style={{ ["--path" as string]: trackMeta.color } as React.CSSProperties}>
        <TopBar />

        <main className="mission-one-screen">
          {/* Compact 1-line Mission Bar */}
          <div className="mission-bar">
            <div className="mission-bar-left">
              <Link href="/verse" className="back-pill" title="Back to Missions">
                <GameIcon name="fa-arrow-left" />
              </Link>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="mission-thumb"
                src={`/covers/${mission.mission_id}.jpg`}
                alt=""
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
              />
              <div style={{ minWidth: 0 }}>
                <div className="mission-bar-title">
                  <GameIcon name={trackMeta.icon} color={trackMeta.color} glow />
                  <h1>{mission.title}</h1>
                </div>
                <div className="mission-bar-meta">
                  <span>{mission.track}</span>
                  <span>·</span>
                  <span>{mission.difficulty}</span>
                  <span>·</span>
                  <span>+{mission.xp_reward} XP</span>
                  <span>·</span>
                  <span><GameIcon name="fa-trophy" color="var(--amber)" /> {mission.badge_unlocked}</span>
                </div>
              </div>
            </div>
            <div className="mission-bar-actions">
              <Link
                href={`/cbt?missionId=${encodeURIComponent(mission.mission_id)}&topic=${encodeURIComponent(mission.title)}`}
                className="btn ghost sm"
                title="Take a 10-question CBT on this mission"
              >
                <GameIcon name="fa-clipboard-check" color="var(--sky)" /> CBT
              </Link>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() =>
                  setAsk({
                    nonce: Date.now(),
                    text: `Present a live visual diagram explaining "${mission.core_concepts[0]}" for this mission ("${mission.title}") and walk me through Step 1.`,
                  })
                }
              >
                <GameIcon name="fa-display" color="var(--violet)" /> Visual
              </button>
              <button
                type="button"
                className={`btn ghost sm ${showStory ? "is-on" : ""}`}
                onClick={() => setShowStory((v) => !v)}
              >
                {showStory ? "Hide brief" : "Brief"}
              </button>
              <button type="button" className="btn ghost sm" onClick={() => void revealHint()}>
                <GameIcon name="fa-lightbulb" color="var(--amber)" /> Hint
              </button>
            </div>
          </div>

          {showStory && (
            <div className="brief-strip">
              <p style={{ margin: 0 }}>{mission.story_context}</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {mission.core_concepts.map((c) => (
                  <span key={c} className="tag">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Compact 3-Step PLAY -> LEARN -> CREATE Stepper */}
          <nav className="stepper compact-stepper" aria-label="Mission steps">
            {mission.tasks.map((t, i) => {
              const done = !!s.completedTasks[t.task_id];
              const prevDone = i === 0 || !!s.completedTasks[mission.tasks[i - 1].task_id];
              const unlocked = done || prevDone || i <= stepIdx;
              return (
                <button
                  key={t.task_id}
                  type="button"
                  className={`step-tab ${i === stepIdx ? "active" : ""} ${done ? "done" : ""}`}
                  disabled={!unlocked}
                  onClick={() => setStepIdx(i)}
                >
                  <span className="step-num">{done ? "✓" : i + 1}</span>
                  <span className="mono step-label">{PHASE_LABEL[t.loop_phase]}</span>
                  <span className="muted step-xp">+{t.xp}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Task Stage — fits cleanly on one screen */}
          <section className="card task-stage">
            <div className="task-prompt-row">
              <span className="phase-pill" style={{ color: trackMeta.color }}>
                {activeTask.loop_phase}
              </span>
              <p className="task-prompt">{renderBackticks(activeTask.prompt)}</p>
            </div>

            {showHintBox && (
              <div className="hint" style={{ marginTop: 0 }}>
                <span className="eyebrow" style={{ color: "var(--amber)", marginRight: 8 }}>
                  VERSE HINT
                </span>
                {activeTask.verse_voice_hint}
              </div>
            )}

            <TaskRenderer
              key={activeTask.task_id}
              mission={mission}
              task={activeTask}
              completed={stepDone}
              onComplete={handleTaskComplete}
              onSnapshot={onSnapshot}
              registerChecker={registerChecker}
            />

            {stepDone && (
              <div className="step-footer">
                <span className="mono" style={{ color: "var(--mint)", fontSize: 13 }}>
                  ✓ {activeTask.loop_phase} complete (+{activeTask.xp} XP)
                </span>
                {!isLastStep ? (
                  <button className="btn path sm" onClick={() => setStepIdx((i) => i + 1)}>
                    Next: {PHASE_LABEL[mission.tasks[stepIdx + 1].loop_phase]} <GameIcon name="fa-arrow-right" />
                  </button>
                ) : (
                  <button className="btn path sm" onClick={() => setJustCompletedMission(true)}>
                    Claim Reward <GameIcon name="fa-trophy" />
                  </button>
                )}
              </div>
            )}
          </section>
        </main>

        {/* Collapsible Floating VERSE Companion */}
        <VerseCompanion
          getMission={getMission}
          tools={tools}
          ask={ask}
          title={`watching ${activeTask.loop_phase} step · tap mic`}
          quickPrompts={[
            `Show me "${mission.core_concepts[0]}" visually`,
            `Help me think through ${activeTask.loop_phase}`,
            "Give me a nudge, not the answer",
            "Test me on this",
          ]}
        />

        {/* Mission Complete Overlay */}
        {justCompletedMission && (
          <div className="complete" role="dialog" aria-modal="true">
            <div className="card">
              <div className="eyebrow" style={{ color: "var(--mint)" }}>
                MISSION COMPLETE · PLAY <GameIcon name="fa-arrow-right" /> LEARN <GameIcon name="fa-arrow-right" /> CREATE
              </div>
              <div className="xp-burst">+{mission.xp_reward} XP</div>
              <h2 className="h2" style={{ marginTop: 4 }}>
                {mission.title}
              </h2>
              <p className="muted" style={{ lineHeight: 1.6, margin: "10px 0 18px" }}>
                {mission.tasks[mission.tasks.length - 1].success_feedback}
              </p>

              <div style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", flexWrap: "wrap", marginBottom: 22 }}>
                <AnimatedBadge name={mission.badge_unlocked} earned size="lg" />
                <span className="tag mint"><GameIcon name="fa-folder-open" /> Project saved: {mission.project_unlock_id}</span>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                {nextRecommended ? (
                  <Link href={`/mission/${nextRecommended.mission_id}`} className="btn path">
                    Next: {nextRecommended.title} <GameIcon name="fa-arrow-right" />
                  </Link>
                ) : (
                  <Link href="/me" className="btn path">
                    View Creator Profile <GameIcon name="fa-arrow-right" />
                  </Link>
                )}
                <Link href="/verse" className="btn ghost">
                  All missions
                </Link>
                <Link
                  href={`/cbt?missionId=${encodeURIComponent(mission.mission_id)}&topic=${encodeURIComponent(mission.title)}`}
                  className="btn ghost"
                >
                  <GameIcon name="fa-clipboard-check" color="var(--sky)" /> Take 10-Question CBT
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </PathTheme>
  );
}
