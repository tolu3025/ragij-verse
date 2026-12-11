"use client";

import { useEffect, useRef, useState } from "react";
import { GameIcon } from "./GameIcon";

const DEFAULT_BARS = [
  0.28, 0.55, 0.78, 0.42, 0.9, 0.65, 0.35, 0.82, 0.96, 0.54, 0.4, 0.74, 0.88, 0.6, 0.36, 0.78, 0.62, 0.46, 0.84,
  0.52, 0.32, 0.44,
];

function fmtTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function VoiceNoteBubble({
  audioUrl,
  durationSec,
  waveform,
  transcript,
  role,
  autoPlay = false,
}: {
  audioUrl: string;
  durationSec?: number;
  waveform?: number[];
  transcript?: string;
  role: "user" | "verse";
  autoPlay?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSec ?? 0);
  const [rate, setRate] = useState<1 | 1.5 | 2>(1);

  const bars = waveform && waveform.length >= 10 ? waveform : DEFAULT_BARS;

  useEffect(() => {
    const el = new Audio(audioUrl);
    audioRef.current = el;

    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
    };
    const onTime = () => setCurrent(el.currentTime);
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("ended", onEnd);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);

    if (autoPlay) {
      el.play().catch(() => {
        // autoplay may be blocked; user can tap play
      });
    }

    return () => {
      el.pause();
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("ended", onEnd);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
    };
  }, [audioUrl, autoPlay]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      el.playbackRate = rate;
      el.play().catch(() => {});
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const seek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    el.currentTime = Math.max(0, Math.min(duration, ratio * duration));
    setCurrent(el.currentTime);
  };

  const pct = duration > 0 ? current / duration : 0;

  return (
    <div className={`vn-bubble role-${role}`}>
      <div className="vn-row">
        <button
          type="button"
          className="vn-play-btn"
          onClick={togglePlay}
          aria-label={playing ? "Pause voice note" : "Play voice note"}
        >
          <GameIcon name={playing ? "fa-pause" : "fa-play"} />
        </button>

        <div className="vn-wave" role="slider" aria-label="Voice note progress" aria-valuenow={Math.round(pct * 100)}>
          {bars.map((h, i) => {
            const barPos = (i + 0.5) / bars.length;
            const filled = barPos <= pct;
            return (
              <button
                key={i}
                type="button"
                className={`vn-bar ${filled ? "filled" : ""}`}
                style={{ height: `${Math.max(20, Math.round(h * 100))}%` }}
                onClick={() => seek(i / bars.length)}
                tabIndex={-1}
                aria-hidden="true"
              />
            );
          })}
        </div>

        <button type="button" className="vn-speed" onClick={cycleRate} title="Playback speed">
          {rate}x
        </button>
      </div>

      <div className="vn-meta">
        <span className="mono">{playing ? fmtTime(current) : fmtTime(duration)}</span>
        <span className="vn-badge">
          <GameIcon name="fa-microphone-lines" /> Voice Note
        </span>
      </div>
    </div>
  );
}
