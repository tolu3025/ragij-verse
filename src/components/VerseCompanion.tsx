"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VerseOrb, type OrbState } from "./VerseOrb";
import { VisualStage } from "./VisualStage";
import { RiveMoodCompanion } from "./RiveMoodCompanion";
import { RagihLogoMark } from "./RagihLogo";
import { RichMessage } from "./RichMessage";
import { VoiceNoteBubble } from "./VoiceNoteBubble";
import { GameIcon } from "./GameIcon";
import { useVerseLive, type LiveTools, type LiveTurn } from "@/lib/useVerseLive";
import { addMemory, buildProgressSnapshot, loadState, pushChat } from "@/lib/store";
import { track } from "@/lib/events";
import type { StageCommand, VisualDeck } from "@/lib/visuals";
import type { MissionContext } from "@/lib/types";

interface QuotedMsg {
  role: "user" | "verse";
  text: string;
}

interface Msg {
  id?: string;
  role: "user" | "verse";
  text: string;
  via?: "voice" | "text" | "vn";
  audioUrl?: string;
  durationSec?: number;
  waveform?: number[];
  autoPlay?: boolean;
  imageDataUrl?: string;
  quoted?: QuotedMsg | null;
}

interface Props {
  /** Returns up-to-date mission context (code, last results) when VERSE needs it. */
  getMission?: () => MissionContext | null;
  tools?: LiveTools;
  greet?: boolean;
  quickPrompts?: string[];
  /** Change `nonce` to open VERSE and send `text` automatically. */
  ask?: { nonce: number; text: string } | null;
  title?: string;
  /** Optional today's challenge summary + link for the login check-in greeting. */
  todayChallenge?: { label: string; href?: string } | null;
  /** "dock" (default floating bottom-right pill) or "page" (full-screen /chat page). */
  mode?: "dock" | "page";
}

/** Compresses a user-selected image to a compact JPEG data URL for fast Vision upload. */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const src = String(reader.result || "");
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const maxSide = 1024;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function renderInline(text: string) {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>
  );
}

/**
 * Collapsible floating VERSE Companion:
 *  - Collapsed: compact bottom-right glass pill with glowing orb + one-tap voice mic
 *    (zero scrolling needed; live captions float above the pill when voice is active).
 *  - Expanded: responsive floating chat panel on desktop, smooth bottom sheet on mobile.
 */
export function VerseCompanion({
  getMission,
  tools,
  greet,
  quickPrompts = [],
  ask,
  title,
  todayChallenge,
  mode = "dock",
}: Props) {
  const isPage = mode === "page";
  const router = useRouter();
  const [open, setOpen] = useState(isPage);
  const [unread, setUnread] = useState(false);
  const [greetingCard, setGreetingCard] = useState<string | null>(null);
  const [activeDeck, setActiveDeck] = useState<VisualDeck | null>(null);
  const [stageStep, setStageStep] = useState(0);
  const [stageCallout, setStageCallout] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);

  // Quote-to-reply, Image attachment, and WhatsApp Voice Call timer state
  const [replyTo, setReplyTo] = useState<QuotedMsg | null>(null);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hydrate recent chat history on the dedicated /chat page
  useEffect(() => {
    if (!isPage) return;
    const saved = loadState().chat ?? [];
    if (saved.length > 0 && msgs.length === 0) {
      const hydrated: Msg[] = saved.slice(-30).map((h, i) => ({
        id: `hist-${i}`,
        role: h.role,
        text: h.text,
        via: h.via,
      }));
      setMsgs(hydrated);
      sessionLog.current = [...hydrated];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPage]);

  // WhatsApp-style Voice Note (VN) recording state
  const [vnRecording, setVnRecording] = useState(false);
  const [vnSeconds, setVnSeconds] = useState(0);
  const [vnBars, setVnBars] = useState<number[]>(Array(16).fill(0.18));
  const [vnError, setVnError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const vnStreamRef = useRef<MediaStream | null>(null);
  const vnChunksRef = useRef<Blob[]>([]);
  const vnSamplesRef = useRef<number[]>([]);
  const vnTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const vnRafRef = useRef<number>(0);
  const vnAudioCtxRef = useRef<AudioContext | null>(null);
  const vnStartAtRef = useRef<number>(0);
  const vnCancelledRef = useRef<boolean>(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);
  const activeDeckRef = useRef<VisualDeck | null>(null);
  const stageStepRef = useRef(0);
  const autoPlayRef = useRef(true);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionLog = useRef<Msg[]>([]);
  const summarizedAt = useRef(0);
  const greeted = useRef(false);

  useEffect(() => {
    activeDeckRef.current = activeDeck;
    stageStepRef.current = stageStep;
    autoPlayRef.current = autoPlay;
  }, [activeDeck, stageStep, autoPlay]);

  useEffect(() => {
    openRef.current = open;
    if (open) {
      setUnread(false);
      setGreetingCard(null);
      requestAnimationFrame(() => {
        chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
      });
    }
  }, [open]);

  // Close drawer on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const missionNow = useCallback(() => getMission?.() ?? null, [getMission]);

  const append = useCallback((m: Msg) => {
    setMsgs((x) => [...x, m]);
    sessionLog.current.push(m);
    pushChat({ role: m.role, text: m.text, via: m.via === "vn" ? "voice" : m.via });
    if (m.role === "verse" && !openRef.current) setUnread(true);
  }, []);

  // ---- Memory: summarise the session into a private note for next time ----
  const summarize = useCallback(
    (extra?: Msg[]) => {
      const log = [...sessionLog.current, ...(extra ?? [])];
      const fresh = log.slice(summarizedAt.current);
      if (fresh.filter((m) => m.role === "user").length < 2) return;
      summarizedAt.current = log.length;
      const mission = missionNow();
      fetch("/api/verse/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ transcript: fresh, missionTitle: mission?.title }),
      })
        .then((r) => r.json())
        .then((d) => d.summary && addMemory(d.summary))
        .catch(() => {});
    },
    [missionNow]
  );

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const handleStageCommand = useCallback(
    (cmd: StageCommand) => {
      clearAutoTimer();
      if (cmd.action === "present" && cmd.deck) {
        setActiveDeck(cmd.deck);
        setStageStep(cmd.stepIndex ?? 0);
        setStageCallout(cmd.callout ?? null);
        setAutoPlay(true);
        setGreetingCard(null);
        setOpen(false);
      } else if (cmd.action === "step") {
        setStageStep(cmd.stepIndex ?? 0);
        setStageCallout(cmd.callout ?? null);
      } else if (cmd.action === "close") {
        setActiveDeck(null);
        setStageCallout(null);
      } else if (cmd.action === "cbt") {
        setActiveDeck(null);
        setStageCallout(null);
        setOpen(false);
        setGreetingCard(null);
        const q = new URLSearchParams();
        if (cmd.topic) q.set("topic", cmd.topic);
        if (cmd.missionId) q.set("missionId", cmd.missionId);
        router.push(`/cbt${q.toString() ? `?${q.toString()}` : ""}`);
      }
    },
    [clearAutoTimer, router]
  );

  const sendDirectorCueRef = useRef<(text: string) => void>(() => {});

  // ---- Realtime voice ----
  const live = useVerseLive({
    mission: getMission?.() ?? null,
    tools,
    onStage: handleStageCommand,
    onInterrupt: () => {
      // Learner interrupted with a question — cancel pending auto-advance and pause auto-flow
      clearAutoTimer();
      if (activeDeckRef.current) setAutoPlay(false);
    },
    onSpeakingDone: () => {
      // Automatically flow to the next visual step after a short natural breath pause
      const deck = activeDeckRef.current;
      const cur = stageStepRef.current;
      if (!deck || !autoPlayRef.current) return;
      if (cur >= deck.steps.length - 1) return;
      clearAutoTimer();
      autoTimerRef.current = setTimeout(() => {
        const d = activeDeckRef.current;
        const c = stageStepRef.current;
        if (!d || !autoPlayRef.current || c >= d.steps.length - 1) return;
        const nextIdx = c + 1;
        const nextStep = d.steps[nextIdx];
        setStageStep(nextIdx);
        setStageCallout(nextStep.callout ?? null);
        sendDirectorCueRef.current(
          `[Visual stage auto-advanced to Step ${nextIdx + 1} of ${d.steps.length}: "${nextStep.title}". Key point: "${nextStep.caption}". Continue explaining this step seamlessly in 2 short sentences without asking "are you ready" — if this is the final step, wrap up with one engaging question.]`
        );
      }, 650);
    },
    onTurn: (t: LiveTurn) => {
      // Transcriptions are disabled in UI so live voice feels like a normal WhatsApp voice call
      if (t.role === "user") {
        track("voice_turn", { mission: missionNow()?.missionId });
        if (activeDeckRef.current && !autoPlayRef.current && /\b(continue|keep going|go on|resume|next step)\b/i.test(t.text)) {
          setAutoPlay(true);
        }
      }
    },
    onEnd: () => {
      clearAutoTimer();
      track("voice_session_ended", { mission: missionNow()?.missionId });
      summarize();
    },
  });

  useEffect(() => {
    sendDirectorCueRef.current = live.sendDirectorCue;
  }, [live.sendDirectorCue]);

  useEffect(() => {
    if (live.status !== "live") {
      setCallSeconds(0);
      return;
    }
    const startAt = Date.now();
    const id = setInterval(() => {
      setCallSeconds(Math.floor((Date.now() - startAt) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [live.status]);

  useEffect(() => () => clearAutoTimer(), [clearAutoTimer]);

  // ---- Typed / Vision / Quoted chat (streams) ----
  const sendText = useCallback(
    async (text: string) => {
      const clean = text.trim();
      const img = pendingImage;
      const quoted = replyTo;
      if (!clean && !img) return;
      setInput("");
      setPendingImage(null);
      setReplyTo(null);

      if (live.status === "live" && !img) {
        const livePayload = quoted
          ? `[Replying to ${quoted.role === "verse" ? "your message" : "my earlier message"}: "${quoted.text.slice(0, 220)}"] ${clean}`
          : clean;
        append({ role: "user", text: clean, via: "text", quoted });
        live.sendText(livePayload);
        return;
      }

      const userMsg: Msg = {
        id: `u-${Date.now()}`,
        role: "user",
        text: clean || (img ? "Sent an image" : ""),
        via: "text",
        imageDataUrl: img ?? undefined,
        quoted,
      };
      append(userMsg);
      track("chat_message", { mission: missionNow()?.missionId, hasImage: !!img, hasQuote: !!quoted });
      setThinking(true);
      requestAnimationFrame(() => {
        chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
      });

      const s = loadState();
      const prevHistory = [...sessionLog.current].slice(-12, -1).map((m) => ({
        role: m.role,
        text: m.text,
        quoted: m.quoted ?? null,
      }));
      const history = [
        ...prevHistory,
        {
          role: "user" as const,
          text: clean || (img ? "Analyze this image and explain what you see." : ""),
          imageDataUrl: img ?? undefined,
          quoted: quoted ?? null,
        },
      ];
      try {
        const res = await fetch("/api/verse/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "chat",
            messages: history,
            profile: s.profile,
            memory: s.memory,
            completed: Object.keys(s.completed),
            progress: buildProgressSnapshot(s),
            mission: missionNow(),
          }),
        });
        const reader = res.body?.getReader();
        const dec = new TextDecoder();
        let rawAcc = "";
        let textAcc = "";
        const processedCmds = new Set<string>();
        setMsgs((x) => [...x, { role: "verse", text: "", via: "text" }]);
        setThinking(false);
        while (reader) {
          const { done, value } = await reader.read();
          if (done) break;
          rawAcc += dec.decode(value, { stream: true });
          // Extract any [[VERSE_STAGE_JSON]]...[[/VERSE_STAGE_JSON]] control directives emitted by tool calls
          textAcc = rawAcc.replace(/\[\[VERSE_STAGE_JSON\]\]([\s\S]*?)\[\[\/VERSE_STAGE_JSON\]\]\n?/g, (full, jsonStr) => {
            if (!processedCmds.has(full)) {
              processedCmds.add(full);
              try {
                handleStageCommand(JSON.parse(jsonStr) as StageCommand);
              } catch {}
            }
            return "";
          });
          setMsgs((x) => [...x.slice(0, -1), { role: "verse", text: textAcc.trimStart(), via: "text" }]);
        }
        const finalClean = textAcc.trim();
        if (finalClean) {
          sessionLog.current.push({ role: "verse", text: finalClean, via: "text" });
          pushChat({ role: "verse", text: finalClean, via: "text" });
        }
        if (!openRef.current) setUnread(true);
      } catch {
        setThinking(false);
        append({ role: "verse", text: "I lost connection for a second. Try that again?" });
      }
    },
    [append, handleStageCommand, live, missionNow, pendingImage, replyTo]
  );

  const handleImagePick = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const dataUrl = await compressImageFile(file);
      setPendingImage(dataUrl);
      inputRef.current?.focus();
    } catch {
      setVnError("Could not read that image. Try another photo.");
    }
  }, []);

  // ---- Greeting on login (asks about today's challenge & how to go about it) ----
  useEffect(() => {
    if (!greet || greeted.current) return;
    greeted.current = true;
    const s = loadState();
    setThinking(true);
    fetch("/api/verse/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "greeting",
        profile: s.profile,
        memory: s.memory,
        completed: Object.keys(s.completed),
        progress: buildProgressSnapshot(s),
        todayChallenge: todayChallenge?.label ?? "",
      }),
    })
      .then((r) => r.text())
      .then((t) => {
        setThinking(false);
        const clean = t.trim();
        if (clean) {
          setMsgs((x) => [...x, { role: "verse", text: clean }]);
          if (!openRef.current) {
            setUnread(true);
            setGreetingCard(clean);
          }
        }
      })
      .catch(() => setThinking(false));
  }, [greet, todayChallenge?.label]);

  // ---- External "ask" auto-opens the drawer ----
  const lastNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!ask || ask.nonce === lastNonce.current) return;
    lastNonce.current = ask.nonce;
    setOpen(true);
    void sendText(ask.text);
  }, [ask, sendText]);

  useEffect(() => () => summarize(), [summarize]);

  useEffect(() => {
    if (open) chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [msgs, thinking, open]);

  const toggleVoice = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (live.status === "live" || live.status === "connecting") live.stop();
    else {
      track("voice_session_started", { mission: missionNow()?.missionId });
      void live.start();
    }
  };

  const orbState: OrbState =
    live.status === "live" ? live.activity : thinking ? "thinking" : live.status === "error" ? "offline" : "idle";

  const statusText =
    live.status === "live"
      ? live.activity === "speaking"
        ? "Speaking — interrupt anytime"
        : live.activity === "thinking"
        ? "Thinking…"
        : "Listening…"
      : live.status === "connecting"
      ? "Connecting voice…"
      : title ?? "Ask or talk to VERSE";

  const cleanupVnRecorder = useCallback(() => {
    if (vnTimerRef.current) {
      clearInterval(vnTimerRef.current);
      vnTimerRef.current = null;
    }
    if (vnRafRef.current) {
      cancelAnimationFrame(vnRafRef.current);
      vnRafRef.current = 0;
    }
    vnStreamRef.current?.getTracks().forEach((t) => t.stop());
    vnStreamRef.current = null;
    vnAudioCtxRef.current?.close().catch(() => {});
    vnAudioCtxRef.current = null;
    recorderRef.current = null;
    setVnRecording(false);
    setVnSeconds(0);
    setVnBars(Array(16).fill(0.18));
  }, []);

  useEffect(() => () => cleanupVnRecorder(), [cleanupVnRecorder]);

  const sendVoiceNoteBlob = useCallback(
    async (blob: Blob, durationSec: number, samples: number[]) => {
      const localUrl = URL.createObjectURL(blob);
      const userId = `vn-${Date.now()}`;
      // Downsample live meter samples into 22 crisp waveform bars
      const wave: number[] = [];
      if (samples.length >= 22) {
        const step = samples.length / 22;
        for (let i = 0; i < 22; i++) {
          wave.push(Math.max(0.18, Math.min(1, samples[Math.floor(i * step)])));
        }
      }

      setMsgs((x) => [
        ...x,
        {
          id: userId,
          role: "user",
          text: "Transcribing voice note…",
          via: "vn",
          audioUrl: localUrl,
          durationSec,
          waveform: wave.length ? wave : undefined,
        },
      ]);
      setThinking(true);
      setVnError(null);
      requestAnimationFrame(() => {
        chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
      });

      try {
        const state = loadState();
        const mission = missionNow();
        const ext = blob.type.includes("mp4") ? "m4a" : "webm";
        const fd = new FormData();
        fd.append("audio", blob, `voice-note.${ext}`);
        fd.append(
          "context",
          JSON.stringify({
            profile: state.profile,
            memory: state.memory,
            completed: Object.keys(state.completed),
            progress: buildProgressSnapshot(state),
            mission,
            messages: sessionLog.current.slice(-14).map((m) => ({ role: m.role, text: m.text })),
          })
        );

        const res = await fetch("/api/verse/voice-note", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Voice note failed");

        const transcript = typeof data?.transcript === "string" ? data.transcript : "Voice note";
        const reply = typeof data?.reply === "string" ? data.reply : "Got your voice note!";
        const audioDataUrl = typeof data?.audioDataUrl === "string" ? data.audioDataUrl : undefined;

        setMsgs((prev) =>
          prev.map((m) => (m.id === userId ? { ...m, text: transcript } : m))
        );
        sessionLog.current.push({ role: "user", text: transcript, via: "vn" });
        pushChat({ role: "user", text: transcript, via: "voice" });
        track("voice_turn", { role: "user", mode: "vn" });

        if (Array.isArray(data?.stageCommands)) {
          for (const cmd of data.stageCommands as StageCommand[]) {
            handleStageCommand(cmd);
          }
        }

        setMsgs((prev) => [
          ...prev,
          {
            role: "verse",
            text: reply,
            via: audioDataUrl ? "vn" : "text",
            audioUrl: audioDataUrl,
            autoPlay: !!audioDataUrl,
          },
        ]);
        sessionLog.current.push({ role: "verse", text: reply, via: audioDataUrl ? "vn" : "text" });
        pushChat({ role: "verse", text: reply, via: audioDataUrl ? "voice" : "text" });
        track("voice_turn", { role: "verse", mode: "vn" });
        requestAnimationFrame(() => {
          chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not send voice note";
        setVnError(msg);
        setMsgs((prev) =>
          prev.map((m) => (m.id === userId ? { ...m, text: "(Failed to transcribe)" } : m))
        );
      } finally {
        setThinking(false);
      }
    },
    [handleStageCommand, missionNow]
  );

  const startVnRecording = useCallback(async () => {
    setVnError(null);
    if (live.status === "live" || live.status === "connecting") {
      live.stop();
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      vnStreamRef.current = stream;
      vnChunksRef.current = [];
      vnSamplesRef.current = [];
      vnCancelledRef.current = false;
      vnStartAtRef.current = Date.now();

      const mime =
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) vnChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const cancelled = vnCancelledRef.current;
        const durationSec = Math.max(1, (Date.now() - vnStartAtRef.current) / 1000);
        const chunks = [...vnChunksRef.current];
        const samples = [...vnSamplesRef.current];
        const mimeOut = recorder.mimeType || "audio/webm";
        cleanupVnRecorder();
        if (!cancelled && chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeOut });
          void sendVoiceNoteBlob(blob, durationSec, samples);
        }
      };

      // Live audio waveform analyser
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        vnAudioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(dataArr);
          const avg = dataArr.reduce((a, b) => a + b, 0) / (dataArr.length * 255);
          const norm = Math.min(1, Math.max(0.14, avg * 2.4));
          vnSamplesRef.current.push(norm);
          setVnBars((prev) => [...prev.slice(1), norm]);
          vnRafRef.current = requestAnimationFrame(tick);
        };
        vnRafRef.current = requestAnimationFrame(tick);
      }

      recorder.start(120);
      setVnRecording(true);
      setVnSeconds(0);
      vnTimerRef.current = setInterval(() => {
        setVnSeconds(Math.floor((Date.now() - vnStartAtRef.current) / 1000));
      }, 250);
    } catch {
      cleanupVnRecorder();
      setVnError("Microphone permission denied — allow mic access to send a voice note.");
    }
  }, [cleanupVnRecorder, live, sendVoiceNoteBlob]);

  const stopVnRecording = useCallback((cancel: boolean) => {
    vnCancelledRef.current = cancel;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupVnRecorder();
    }
  }, [cleanupVnRecorder]);

  const lastVerseMsg = [...msgs].reverse().find((m) => m.role === "verse");

  return (
    <>
      {/* Live AI-directed Visual Presentation Stage */}
      {activeDeck && (
        <VisualStage
          deck={activeDeck}
          stepIndex={stageStep}
          liveCallout={stageCallout}
          speaking={live.status === "live" && live.activity === "speaking"}
          companionState={orbState}
          audioLevel={live.level}
          speechText={live.caption?.role === "verse" ? live.caption.text : ""}
          voiceLive={live.status === "live"}
          autoPlay={autoPlay}
          onToggleAutoPlay={() => {
            clearAutoTimer();
            setAutoPlay((v) => {
              const next = !v;
              if (next && live.status === "live" && stageStep < activeDeck.steps.length - 1) {
                const nextIdx = stageStep + 1;
                const nextStep = activeDeck.steps[nextIdx];
                setStageStep(nextIdx);
                setStageCallout(nextStep.callout ?? null);
                live.sendDirectorCue(
                  `[Learner resumed auto-flow. Now on Step ${nextIdx + 1} of ${activeDeck.steps.length}: "${nextStep.title}". Continue explaining seamlessly in 2 short sentences.]`
                );
              }
              return next;
            });
          }}
          onStepChange={(idx) => {
            clearAutoTimer();
            setStageStep(idx);
            setStageCallout(null);
          }}
          onExplainStep={(idx) => {
            clearAutoTimer();
            const st = activeDeck.steps[idx];
            if (!st) return;
            const prompt = `Explain Step ${idx + 1} ("${st.title}") of the visual presentation "${activeDeck.title}" clearly and briefly.`;
            if (live.status === "live") {
              live.sendText(prompt);
            } else {
              setOpen(true);
              void sendText(prompt);
            }
          }}
          onClose={() => {
            clearAutoTimer();
            setActiveDeck(null);
            setStageCallout(null);
          }}
        />
      )}

      {/* Subtle backdrop on mobile when open (dock mode only) */}
      {!isPage && open && <div className="companion-backdrop" onClick={() => setOpen(false)} aria-hidden />}

      {/* Hidden file input for image sending */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleImagePick}
      />

      <div className={isPage ? "chat-page-host" : "companion-dock"}>
        {/* Minimized WhatsApp-style call bar while collapsed (no transcriptions) */}
        {!isPage && !open && (live.status === "live" || live.status === "connecting") && (
          <div className="dock-toast" onClick={() => setOpen(true)} role="button" tabIndex={0}>
            <span className="status-dot live" />
            <span>
              {live.status === "connecting"
                ? "Calling VERSE…"
                : `VERSE Voice Call · ${Math.floor(callSeconds / 60)}:${callSeconds % 60 < 10 ? "0" : ""}${callSeconds % 60}`}
            </span>
          </div>
        )}
        {!isPage && !open && live.status !== "live" && live.error && (
          <div className="dock-toast err-toast" onClick={() => setOpen(true)}>
            {live.error}
          </div>
        )}
        {!isPage && !open && live.status !== "live" && !live.error && greetingCard && (
          <div className="greeting-bubble" role="region" aria-label="VERSE daily check-in">
            <div className="greeting-head">
              <span className="eyebrow" style={{ color: "var(--amber)" }}>
                VERSE CHECK-IN
              </span>
              <button
                type="button"
                className="icon-close"
                style={{ width: 24, height: 24, fontSize: 11 }}
                onClick={() => setGreetingCard(null)}
                aria-label="Dismiss greeting"
              >
                ✕
              </button>
            </div>
            <p className="greeting-text">{greetingCard}</p>
            <div className="greeting-actions">
              <button
                type="button"
                className="btn path sm"
                onClick={() => {
                  setGreetingCard(null);
                  setOpen(true);
                  void sendText("Let's plan how to go about today's challenge step by step.");
                }}
              >
                <GameIcon name="fa-comments" /> Plan together
              </button>
              <button
                type="button"
                className="btn ghost sm"
                onClick={(e) => {
                  setGreetingCard(null);
                  toggleVoice(e);
                }}
              >
                <GameIcon name="fa-microphone" color="var(--violet)" /> Talk it out
              </button>
              {todayChallenge?.href && (
                <Link href={todayChallenge.href} className="btn ghost sm" onClick={() => setGreetingCard(null)}>
                  <GameIcon name="fa-bolt" color="var(--amber)" /> Jump in
                </Link>
              )}
            </div>
          </div>
        )}
        {!isPage && !open && live.status !== "live" && !live.error && !greetingCard && unread && lastVerseMsg && (
          <div className="dock-toast" onClick={() => setOpen(true)} role="button" tabIndex={0}>
            <b>VERSE: </b>
            <span>{lastVerseMsg.text.slice(0, 95)}{lastVerseMsg.text.length > 95 ? "…" : ""}</span>
          </div>
        )}

        {/* Expanded collapsible floating drawer OR full-screen /chat panel */}
        {(isPage || open) && (
          <aside className={`card ${isPage ? "chat-screen-panel" : "companion-drawer"}`} aria-label="VERSE Companion Chat">
            <div className="companion-head">
              <VerseOrb state={orbState} level={live.level} size={isPage ? 42 : 38} />
              <div className="who">
                <b>VERSE</b>
                <div className="muted" style={{ fontSize: 12, marginTop: 1 }}>
                  <span className={`status-dot ${live.status === "live" ? "live" : ""}`} />
                  {statusText}
                </div>
              </div>
              {!isPage && (
                <>
                  <Link
                    href="/chat"
                    className="icon-close"
                    title="Open full Chat screen"
                    aria-label="Open full Chat screen"
                    onClick={() => setOpen(false)}
                  >
                    <GameIcon name="fa-up-right-from-square" />
                  </Link>
                  <button
                    type="button"
                    className="icon-close"
                    onClick={() => setOpen(false)}
                    aria-label="Minimize VERSE chat"
                    title="Minimize (Esc)"
                  >
                    ✕
                  </button>
                </>
              )}
            </div>

            {!isPage && live.status !== "live" && live.status !== "connecting" && (
              <RiveMoodCompanion
                state={orbState}
                level={live.level}
                speechText=""
                height={134}
                label={statusText}
                showMoodPills
              />
            )}

            {/* Normal WhatsApp-style Voice Call Screen (no transcriptions) */}
            {live.status === "live" || live.status === "connecting" ? (
              <div className="wa-call-screen" role="region" aria-label="VERSE Voice Call">
                <div className="wa-call-top">
                  <span className="wa-call-enc">
                    <GameIcon name="fa-lock" /> End-to-end voice call
                  </span>
                  <h2 className="wa-call-name">VERSE</h2>
                  <div className="wa-call-timer mono">
                    {live.status === "connecting"
                      ? "Calling…"
                      : live.muted
                      ? `Muted · ${Math.floor(callSeconds / 60)}:${callSeconds % 60 < 10 ? "0" : ""}${callSeconds % 60}`
                      : `${Math.floor(callSeconds / 60)}:${callSeconds % 60 < 10 ? "0" : ""}${callSeconds % 60}`}
                  </div>
                </div>

                <div className="wa-call-avatar-wrap">
                  <span
                    className={`wa-call-ring ${live.activity === "speaking" ? "is-speaking" : ""}`}
                    style={{ transform: `scale(${1 + Math.min(live.level, 1) * 0.35})` }}
                    aria-hidden="true"
                  />
                  <RagihLogoMark
                    size={120}
                    moodOverride={live.activity === "speaking" ? "hype" : "happy"}
                    interactive={false}
                  />
                </div>

                <div className="wa-call-status">
                  {live.status === "connecting"
                    ? "Ringing…"
                    : live.muted
                    ? "Microphone muted"
                    : live.activity === "speaking"
                    ? "VERSE is speaking"
                    : live.activity === "thinking"
                    ? "Thinking…"
                    : "Listening"}
                </div>

                <div className="wa-call-actions">
                  <button
                    type="button"
                    className={`wa-call-btn ${live.muted ? "is-muted" : ""}`}
                    onClick={live.toggleMute}
                    aria-label={live.muted ? "Unmute microphone" : "Mute microphone"}
                    title={live.muted ? "Unmute" : "Mute"}
                  >
                    <GameIcon name={live.muted ? "fa-microphone-slash" : "fa-microphone"} />
                  </button>
                  <button
                    type="button"
                    className="wa-call-btn hangup"
                    onClick={toggleVoice}
                    aria-label="End voice call"
                    title="End call"
                  >
                    <GameIcon name="fa-phone-slash" />
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div className="chat" ref={chatRef}>
              {msgs.length === 0 && !thinking && (
                <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
                  Send a message, drop a photo, or record a WhatsApp-style voice note. Tap{" "}
                  <GameIcon name="fa-reply" /> on any message to quote &amp; reply.
                </div>
              )}
              {msgs.map((m, i) => (
                <div
                  key={m.id ?? i}
                  className={`msg-row role-${m.role}`}
                  onDoubleClick={() => {
                    if (m.text?.trim()) {
                      setReplyTo({ role: m.role, text: m.text });
                      inputRef.current?.focus();
                    }
                  }}
                >
                  <div className={`msg ${m.role} ${m.audioUrl ? "has-vn" : ""}`}>
                    {m.quoted && (
                      <div className={`msg-quote from-${m.quoted.role}`}>
                        <b>{m.quoted.role === "verse" ? "VERSE" : "You"}</b>
                        <span>{m.quoted.text.slice(0, 120)}{m.quoted.text.length > 120 ? "…" : ""}</span>
                      </div>
                    )}
                    {m.imageDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.imageDataUrl} alt="Uploaded attachment" className="msg-img" />
                    )}
                    {m.audioUrl ? (
                      <VoiceNoteBubble
                        audioUrl={m.audioUrl}
                        durationSec={m.durationSec}
                        waveform={m.waveform}
                        role={m.role}
                        autoPlay={m.autoPlay}
                      />
                    ) : (
                      m.text && <RichMessage text={m.text} />
                    )}
                  </div>
                  {m.text?.trim() && (
                    <button
                      type="button"
                      className="msg-reply-btn"
                      title="Quote & reply"
                      aria-label="Quote and reply to this message"
                      onClick={() => {
                        setReplyTo({ role: m.role, text: m.text });
                        inputRef.current?.focus();
                      }}
                    >
                      <GameIcon name="fa-reply" />
                    </button>
                  )}
                </div>
              ))}
              {thinking && <div className="msg verse muted">…</div>}
            </div>

            {(live.error || vnError) && <div className="err">{vnError || live.error}</div>}

            {quickPrompts.length > 0 && !vnRecording && !pendingImage && !replyTo && (
              <div className="quick">
                {quickPrompts.map((q) => (
                  <button key={q} type="button" onClick={() => sendText(q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Quoted message preview bar (WhatsApp-style) */}
            {replyTo && (
              <div className="reply-preview-bar">
                <div className="reply-preview-body">
                  <b>Replying to {replyTo.role === "verse" ? "VERSE" : "yourself"}</b>
                  <span>{replyTo.text.slice(0, 110)}{replyTo.text.length > 110 ? "…" : ""}</span>
                </div>
                <button
                  type="button"
                  className="reply-preview-close"
                  onClick={() => setReplyTo(null)}
                  aria-label="Cancel quote reply"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Pending image attachment preview */}
            {pendingImage && (
              <div className="img-preview-bar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pendingImage} alt="Selected preview" />
                <div className="img-preview-meta">
                  <b>Image attached</b>
                  <span className="muted">Add a caption or tap Send</span>
                </div>
                <button
                  type="button"
                  className="reply-preview-close"
                  onClick={() => setPendingImage(null)}
                  aria-label="Remove image"
                >
                  ✕
                </button>
              </div>
            )}

            {vnRecording ? (
              <div className="composer vn-recording-bar" role="region" aria-label="Recording voice note">
                <button
                  type="button"
                  className="vn-cancel-btn"
                  onClick={() => stopVnRecording(true)}
                  title="Discard voice note"
                  aria-label="Discard voice note"
                >
                  <GameIcon name="fa-trash" />
                </button>
                <div className="vn-rec-status">
                  <span className="vn-rec-dot" />
                  <span className="mono">
                    {Math.floor(vnSeconds / 60)}:{vnSeconds % 60 < 10 ? "0" : ""}
                    {vnSeconds % 60}
                  </span>
                </div>
                <div className="vn-live-bars" aria-hidden="true">
                  {vnBars.map((h, i) => (
                    <i key={i} style={{ height: `${Math.max(18, Math.round(h * 100))}%` }} />
                  ))}
                </div>
                <button
                  type="button"
                  className="vn-send-btn"
                  onClick={() => stopVnRecording(false)}
                  title="Send voice note"
                  aria-label="Send voice note"
                >
                  <GameIcon name="fa-paper-plane" />
                </button>
              </div>
            ) : (
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendText(input);
                }}
              >
                <button
                  type="button"
                  className="img-attach-btn"
                  onClick={() => fileInputRef.current?.click()}
                  title="Send an image"
                  aria-label="Attach image"
                >
                  <GameIcon name="fa-image" />
                </button>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    pendingImage
                      ? "Add a caption for this image…"
                      : replyTo
                      ? "Write your reply…"
                      : "Message VERSE, photo, or VN"
                  }
                />
                {input.trim() || pendingImage ? (
                  <button type="submit" className="vn-send-btn" title="Send message" aria-label="Send message">
                    <GameIcon name="fa-paper-plane" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="vn-rec-trigger"
                    onClick={() => void startVnRecording()}
                    title="Record WhatsApp-style Voice Note"
                    aria-label="Record voice note"
                  >
                    <GameIcon name="fa-microphone-lines" />
                  </button>
                )}
                <button
                  type="button"
                  className={`mic ${live.status}`}
                  onClick={toggleVoice}
                  title="Start voice call"
                  aria-label="Start voice call"
                >
                  <GameIcon name="fa-phone-volume" />
                </button>
              </form>
            )}
            </>
            )}
          </aside>
        )}

        {/* Always-accessible floating trigger pill (dock mode only) */}
        {!isPage && (
          <div className={`dock-pill ${open ? "is-open" : ""} ${live.status === "live" ? "is-live" : ""}`}>
          <button
            type="button"
            className="dock-trigger"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Collapse VERSE chat" : "Open VERSE chat"}
          >
            <VerseOrb state={orbState} level={live.level} size={30} />
            <span className="dock-label">
              <b>VERSE</b>
              <small>{live.status === "live" ? live.activity : open ? "Hide chat" : "Ask AI"}</small>
            </span>
            {unread && !open && <span className="unread-dot" aria-label="New message" />}
          </button>
          <button
            type="button"
            className={`mic dock-mic ${live.status}`}
            onClick={toggleVoice}
            title={live.status === "live" ? "End voice" : "Talk to VERSE live"}
            aria-label={live.status === "live" ? "End voice session" : "Start realtime voice"}
          >
            <GameIcon name={live.status === "live" ? "fa-stop" : "fa-microphone"} />
          </button>
        </div>
        )}
      </div>
    </>
  );
}
