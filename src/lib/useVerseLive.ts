"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildProgressSnapshot, loadState } from "./store";
import { resolveDeckFromTool, type StageCommand } from "./visuals";
import type { MissionContext } from "./types";

/**
 * Realtime voice with VERSE over the OpenAI Realtime API (WebRTC).
 *  - server mints an ephemeral client secret + VERSE persona (/api/verse/live-token)
 *  - browser opens a direct WebRTC peer connection to OpenAI for full-duplex
 *    speech-to-speech with native echo cancellation and barge-in interruption
 *  - VERSE can call mission tools over the oai-events data channel:
 *    get_learner_code, run_checks, reveal_next_hint
 */

export type LiveStatus = "idle" | "connecting" | "live" | "error";
export type LiveActivity = "listening" | "thinking" | "speaking";

export interface LiveTools {
  getCode?: () => string;
  runChecks?: () => Promise<{ results: { label: string; pass: boolean }[]; error: string | null; logs: string[] }>;
  showHint?: () => string | null;
}

export interface LiveTurn {
  role: "user" | "verse";
  text: string;
}

interface Options {
  mission?: MissionContext | null;
  tools?: LiveTools;
  onTurn?: (t: LiveTurn) => void;
  onEnd?: (transcript: LiveTurn[]) => void;
  onStage?: (cmd: StageCommand) => void;
  onSpeakingDone?: () => void;
  onInterrupt?: () => void;
}

export function useVerseLive({ mission, tools, onTurn, onEnd, onStage, onSpeakingDone, onInterrupt }: Options = {}) {
  const [status, setStatus] = useState<LiveStatus>("idle");
  const [activity, setActivity] = useState<LiveActivity>("listening");
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState<LiveTurn | null>(null);
  const [level, setLevel] = useState(0);
  const [muted, setMuted] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);

  const verseBuf = useRef("");
  const transcript = useRef<LiveTurn[]>([]);
  const toolNamesRef = useRef<Map<string, string>>(new Map());
  const handledCallsRef = useRef<Set<string>>(new Set());
  const activeResponseIdRef = useRef<string | null>(null);
  const isSpeakingRef = useRef(false);
  const userSpeakingRef = useRef(false);
  const interruptConfirmRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interruptedResponseIdsRef = useRef<Set<string>>(new Set());

  const toolsRef = useRef(tools);
  const onTurnRef = useRef(onTurn);
  const onEndRef = useRef(onEnd);
  const onStageRef = useRef(onStage);
  const onSpeakingDoneRef = useRef(onSpeakingDone);
  const onInterruptRef = useRef(onInterrupt);
  const missionRef = useRef(mission);
  useEffect(() => {
    toolsRef.current = tools;
    onTurnRef.current = onTurn;
    onEndRef.current = onEnd;
    onStageRef.current = onStage;
    onSpeakingDoneRef.current = onSpeakingDone;
    onInterruptRef.current = onInterrupt;
    missionRef.current = mission;
  });

  const sendEvent = useCallback((payload: Record<string, unknown>) => {
    const dc = dcRef.current;
    if (dc && dc.readyState === "open") {
      dc.send(JSON.stringify(payload));
    }
  }, []);

  const recordTurn = useCallback((role: "user" | "verse", text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const t: LiveTurn = { role, text: clean };
    transcript.current.push(t);
    onTurnRef.current?.(t);
  }, []);

  const cancelCurrentOutput = useCallback(() => {
    const respId = activeResponseIdRef.current;
    const wasSpeaking = isSpeakingRef.current;
    if (!respId && !wasSpeaking) return;

    // Cut local playback immediately (0ms) so WebRTC jitter-buffer tail cannot bleed into the mic
    if (audioElRef.current) audioElRef.current.muted = true;

    if (respId) {
      if (interruptedResponseIdsRef.current.size > 40) interruptedResponseIdsRef.current.clear();
      interruptedResponseIdsRef.current.add(respId);
      sendEvent({ type: "response.cancel" });
      activeResponseIdRef.current = null;
    }
    if (wasSpeaking || respId) {
      // Flush server WebRTC audio buffer immediately and truncate assistant context to played audio
      sendEvent({ type: "output_audio_buffer.clear" });
      isSpeakingRef.current = false;
    }

    if (verseBuf.current.trim()) {
      const partial = verseBuf.current.trim();
      recordTurn("verse", /[.!?…]$/.test(partial) ? partial : `${partial}…`);
      verseBuf.current = "";
    }
  }, [recordTurn, sendEvent]);

  const handleToolCall = useCallback(
    async (callId: string, name: string, rawArgs?: string) => {
      setActivity("thinking");
      let args: Record<string, unknown> = {};
      try {
        args = rawArgs ? JSON.parse(rawArgs) : {};
      } catch {}

      let result: Record<string, unknown> = {};
      try {
        if (name === "get_learner_code") {
          result = { code: toolsRef.current?.getCode?.() ?? "(not in a mission)" };
        } else if (name === "run_checks") {
          result = toolsRef.current?.runChecks ? await toolsRef.current.runChecks() : { error: "not in a mission" };
        } else if (name === "reveal_next_hint") {
          result = { hint: toolsRef.current?.showHint?.() ?? "no more hints" };
        } else if (name === "present_visual") {
          const deck = resolveDeckFromTool(args);
          onStageRef.current?.({ action: "present", deck, stepIndex: 0 });
          result = {
            status: "presented_on_screen",
            title: deck.title,
            total_steps: deck.steps.length,
            steps: deck.steps.map((s, i) => `${i}: ${s.title}`),
          };
        } else if (name === "highlight_step") {
          const stepIndex = Number(args.step_index ?? 0);
          const callout = typeof args.callout === "string" ? args.callout : undefined;
          onStageRef.current?.({ action: "step", stepIndex, callout });
          result = { status: "highlighted", step_index: stepIndex };
        } else if (name === "close_visual") {
          onStageRef.current?.({ action: "close" });
          result = { status: "closed" };
        } else if (name === "launch_cbt") {
          const topic = typeof args.topic === "string" ? args.topic : missionRef.current?.title || "Tech Foundations";
          const missionId = typeof args.mission_id === "string" ? args.mission_id : missionRef.current?.missionId;
          onStageRef.current?.({ action: "cbt", topic, missionId });
          result = { status: "launching_cbt_page", topic, questions: 10 };
        } else {
          result = { error: `unknown tool: ${name}` };
        }
      } catch (e) {
        result = { error: String(e) };
      }

      sendEvent({
        type: "conversation.item.create",
        item: {
          type: "function_call_output",
          call_id: callId,
          output: JSON.stringify(result),
        },
      });
      if (!userSpeakingRef.current) {
        sendEvent({ type: "response.create" });
      }
    },
    [sendEvent]
  );

  const onServerEvent = useCallback(
    (ev: Record<string, unknown>) => {
      const type = String(ev.type || "");

      if (type === "response.created") {
        const id = (ev.response as { id?: string } | undefined)?.id;
        if (id) activeResponseIdRef.current = id;
        if (!userSpeakingRef.current) {
          if (audioElRef.current) audioElRef.current.muted = false;
          setActivity("thinking");
        }
      } else if (type === "input_audio_buffer.speech_started") {
        // Ignore brief background noises (claps, clicks, coughs < 380ms) while VERSE is speaking.
        // Only interrupt & pause auto-flow once sustained human speech is confirmed.
        if (interruptConfirmRef.current) clearTimeout(interruptConfirmRef.current);
        if (isSpeakingRef.current) {
          interruptConfirmRef.current = setTimeout(() => {
            interruptConfirmRef.current = null;
            userSpeakingRef.current = true;
            cancelCurrentOutput();
            onInterruptRef.current?.();
            setCaption((c) => (c?.role === "verse" ? null : c));
            setActivity("listening");
          }, 380);
        } else {
          userSpeakingRef.current = true;
          setActivity("listening");
        }
      } else if (type === "input_audio_buffer.speech_stopped") {
        // If speech ended before 380ms while VERSE was talking, it was just a noise blip — keep playing!
        if (interruptConfirmRef.current) {
          clearTimeout(interruptConfirmRef.current);
          interruptConfirmRef.current = null;
        }
        userSpeakingRef.current = false;
      } else if (type === "conversation.item.input_audio_transcription.delta") {
        const d = String(ev.delta || "");
        if (d) {
          // Real transcribed words confirm it's actual speech, not background noise
          if (interruptConfirmRef.current && /[a-zA-Z]{2,}/.test(d)) {
            clearTimeout(interruptConfirmRef.current);
            interruptConfirmRef.current = null;
            userSpeakingRef.current = true;
            cancelCurrentOutput();
            onInterruptRef.current?.();
          }
          setCaption((c) => ({ role: "user", text: (c?.role === "user" ? c.text : "") + d }));
        }
      } else if (type === "conversation.item.input_audio_transcription.completed") {
        const text = String(ev.transcript || "").trim();
        if (text) {
          setCaption({ role: "user", text });
          recordTurn("user", text);
        }
      } else if (type === "output_audio_buffer.started") {
        if (!userSpeakingRef.current) {
          if (audioElRef.current) audioElRef.current.muted = false;
          isSpeakingRef.current = true;
          setActivity("speaking");
        }
      } else if (type === "output_audio_buffer.stopped") {
        isSpeakingRef.current = false;
        setActivity("listening");
        if (!userSpeakingRef.current) {
          onSpeakingDoneRef.current?.();
        }
      } else if (type === "output_audio_buffer.cleared") {
        isSpeakingRef.current = false;
        setActivity("listening");
      } else if (type === "response.output_audio_transcript.delta" || type === "response.audio_transcript.delta") {
        const respId = String(ev.response_id || "");
        if ((respId && interruptedResponseIdsRef.current.has(respId)) || userSpeakingRef.current) return;
        const delta = String(ev.delta || "");
        if (delta) {
          verseBuf.current += delta;
          setCaption({ role: "verse", text: verseBuf.current });
          setActivity("speaking");
        }
      } else if (type === "response.output_audio_transcript.done" || type === "response.audio_transcript.done") {
        const respId = String(ev.response_id || "");
        if (respId && interruptedResponseIdsRef.current.has(respId)) {
          verseBuf.current = "";
          return;
        }
        const finalText = String(ev.transcript || verseBuf.current).trim();
        verseBuf.current = "";
        if (finalText) {
          setCaption({ role: "verse", text: finalText });
          recordTurn("verse", finalText);
        }
      } else if (type === "response.output_item.added") {
        const item = ev.item as { type?: string; call_id?: string; name?: string } | undefined;
        if (item?.type === "function_call" && item.call_id && item.name) {
          toolNamesRef.current.set(item.call_id, item.name);
        }
      } else if (type === "response.output_item.done") {
        const item = ev.item as { type?: string; call_id?: string; name?: string; arguments?: string } | undefined;
        if (item?.type === "function_call" && item.call_id) {
          const name = item.name || toolNamesRef.current.get(item.call_id) || "";
          if (name && !handledCallsRef.current.has(item.call_id)) {
            handledCallsRef.current.add(item.call_id);
            void handleToolCall(item.call_id, name, item.arguments);
          }
        }
      } else if (type === "response.function_call_arguments.done") {
        const callId = String(ev.call_id || "");
        const name = String(ev.name || "") || toolNamesRef.current.get(callId) || "";
        const rawArgs = typeof ev.arguments === "string" ? ev.arguments : undefined;
        if (callId && name && !handledCallsRef.current.has(callId)) {
          handledCallsRef.current.add(callId);
          void handleToolCall(callId, name, rawArgs);
        }
      } else if (type === "response.done") {
        const resp = ev.response as { id?: string; status?: string } | undefined;
        const respId = resp?.id;
        if (respId && activeResponseIdRef.current === respId) {
          activeResponseIdRef.current = null;
        }
        const wasCancelled =
          resp?.status === "cancelled" || (respId ? interruptedResponseIdsRef.current.has(respId) : false);
        if (!wasCancelled && verseBuf.current.trim()) {
          recordTurn("verse", verseBuf.current);
        }
        verseBuf.current = "";
        if (wasCancelled && !isSpeakingRef.current) {
          setActivity("listening");
        }
      } else if (type === "error") {
        const errObj = ev.error as { code?: string; message?: string } | undefined;
        const code = String(errObj?.code || "");
        const msg = String(errObj?.message || "");
        // Ignore harmless race errors when cancelling an already-finished or server-cancelled turn
        if (
          code === "response_cancel_not_active" ||
          code === "item_delete_not_found" ||
          /no active response|buffer is empty|does not exist/i.test(msg)
        ) {
          return;
        }
        setError(msg || "Voice session error.");
      }
    },
    [cancelCurrentOutput, handleToolCall, recordTurn, sendEvent]
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    try {
      dcRef.current?.close();
    } catch {}
    try {
      pcRef.current?.close();
    } catch {}
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    if (audioElRef.current) {
      audioElRef.current.srcObject = null;
      audioElRef.current.remove();
    }
    audioCtxRef.current?.close().catch(() => {});

    dcRef.current = null;
    pcRef.current = null;
    micStreamRef.current = null;
    audioElRef.current = null;
    audioCtxRef.current = null;
    analyserRef.current = null;
    activeResponseIdRef.current = null;
    isSpeakingRef.current = false;
    userSpeakingRef.current = false;
    if (interruptConfirmRef.current) {
      clearTimeout(interruptConfirmRef.current);
      interruptConfirmRef.current = null;
    }
    interruptedResponseIdsRef.current.clear();
    toolNamesRef.current.clear();
    handledCallsRef.current.clear();

    if (verseBuf.current.trim()) {
      recordTurn("verse", verseBuf.current);
      verseBuf.current = "";
    }
    const t = transcript.current;
    transcript.current = [];
    setStatus((s) => {
      if (s === "live" || s === "connecting") onEndRef.current?.(t);
      return "idle";
    });
    setCaption(null);
    setLevel(0);
  }, [recordTurn]);

  const start = useCallback(async () => {
    if (pcRef.current) return;
    setError(null);
    setStatus("connecting");

    try {
      const s = loadState();
      const tokenRes = await fetch("/api/verse/live-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: s.profile,
          memory: s.memory,
          completed: Object.keys(s.completed),
          progress: buildProgressSnapshot(s),
          mission: missionRef.current ? { ...missionRef.current, code: toolsRef.current?.getCode?.() } : null,
        }),
      });
      const data = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(data.error || "Voice unavailable");

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      // Play VERSE's audio stream and tap it for orb audio-level animation
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      audioEl.style.display = "none";
      document.body.appendChild(audioEl);
      audioElRef.current = audioEl;

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        audioEl.srcObject = remoteStream;
        try {
          const ctx = new AudioContext();
          const src = ctx.createMediaStreamSource(remoteStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
        } catch {
          /* orb level is decorative; ignore if analyser fails */
        }
      };

      // Capture local microphone
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      micStreamRef.current = micStream;
      micStream.getTracks().forEach((track) => pc.addTrack(track, micStream));

      // Data channel for transcripts, turn events & mission tool calls
      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;
      dc.onmessage = (e) => {
        try {
          onServerEvent(JSON.parse(e.data));
        } catch {
          /* ignore non-JSON frames */
        }
      };
      dc.onopen = () => {
        setStatus("live");
        setActivity("thinking");
        // Trigger VERSE's opening turn directly from session instructions (no fake user item in history)
        dc.send(JSON.stringify({ type: "response.create" }));
      };
      dc.onclose = () => {
        if (pcRef.current) stop();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setError("Voice connection dropped.");
          stop();
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpRes = await fetch(
        `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(data.model)}`,
        {
          method: "POST",
          body: offer.sdp,
          headers: {
            Authorization: `Bearer ${data.token}`,
            "Content-Type": "application/sdp",
          },
        }
      );

      if (!sdpRes.ok) {
        const rawErr = await sdpRes.text().catch(() => "");
        let msg = rawErr;
        try {
          msg = JSON.parse(rawErr)?.error?.message || rawErr;
        } catch {}
        throw new Error(msg || `WebRTC handshake failed (${sdpRes.status})`);
      }

      const answerSdp = await sdpRes.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

      const buf = new Uint8Array(128);
      let smoothed = 0;
      const tick = () => {
        const a = analyserRef.current;
        if (a) {
          a.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (const v of buf) {
            const norm = (v - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          // Boost & smooth RMS so normal conversational speech drives 0.15..1.0 cleanly and pauses hit 0
          const raw = rms < 0.012 ? 0 : Math.min(1, rms * 4.2);
          smoothed = smoothed * 0.45 + raw * 0.55;
          setLevel(smoothed);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      console.warn("VERSE voice error:", e);
      setError(e instanceof Error ? e.message : "Couldn't start voice");
      setStatus("error");
      try {
        dcRef.current?.close();
        pcRef.current?.close();
      } catch {}
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioElRef.current?.remove();
      audioCtxRef.current?.close().catch(() => {});
      dcRef.current = null;
      pcRef.current = null;
      micStreamRef.current = null;
      audioElRef.current = null;
      audioCtxRef.current = null;
      analyserRef.current = null;
      activeResponseIdRef.current = null;
      isSpeakingRef.current = false;
      userSpeakingRef.current = false;
      interruptedResponseIdsRef.current.clear();
    }
  }, [onServerEvent, stop]);

  /** Send a typed message into the active voice session. */
  const sendText = useCallback(
    (text: string) => {
      cancelCurrentOutput();
      sendEvent({
        type: "conversation.item.create",
        item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
      });
      sendEvent({ type: "response.create" });
      transcript.current.push({ role: "user", text });
    },
    [cancelCurrentOutput, sendEvent]
  );

  /** Triggers a continuation turn in voice mode without polluting the visible user transcript. */
  const sendDirectorCue = useCallback(
    (text: string) => {
      if (userSpeakingRef.current) return;
      sendEvent({
        type: "conversation.item.create",
        item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
      });
      sendEvent({ type: "response.create" });
    },
    [sendEvent]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      micStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  }, []);

  useEffect(() => {
    if (status === "idle" || status === "error") setMuted(false);
  }, [status]);

  useEffect(() => () => stop(), [stop]);

  return { status, activity, error, caption, level, muted, toggleMute, start, stop, sendText, sendDirectorCue };
}
