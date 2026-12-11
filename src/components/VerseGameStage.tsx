"use client";

import { useEffect, useRef } from "react";
import type { OrbState } from "./VerseOrb";

interface Props {
  state: OrbState;
  /** Realtime audio level 0..1 when VERSE is speaking. */
  level?: number;
  height?: number;
  label?: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const PALETTE: Record<OrbState, { primary: string; secondary: string; eye: string }> = {
  idle: { primary: "#8b5cff", secondary: "#5fc8ff", eye: "#5fc8ff" },
  listening: { primary: "#2ee6a6", secondary: "#5fc8ff", eye: "#2ee6a6" },
  thinking: { primary: "#a78bfa", secondary: "#ffb547", eye: "#ffb547" },
  speaking: { primary: "#ffb547", secondary: "#ff5fa2", eye: "#ffffff" },
  offline: { primary: "#64748b", secondary: "#475569", eye: "#94a3b8" },
};

/**
 * 60fps interactive animated gaming-style VERSE companion video stage.
 * Reacts in real time to idle / listening / thinking / speaking states,
 * audio levels, cursor gaze tracking, and click spark bursts.
 * Matches the Rive scene in rive/verse-companion/scene.rml.
 */
export function VerseGameStage({ state, level = 0, height = 132, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<OrbState>(state);
  const levelRef = useRef(level);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const sparksRef = useRef<Spark[]>([]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let smoothLevel = 0;

    // Drifting ambient stars/particles
    const stars = Array.from({ length: 26 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.6,
      s: 0.0004 + Math.random() * 0.001,
    }));

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || height;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      t += 0.016;

      const cur = stateRef.current;
      const pal = PALETTE[cur];
      const targetLvl =
        cur === "speaking" ? Math.max(levelRef.current, 0.28 + Math.abs(Math.sin(t * 7.5)) * 0.45) : cur === "listening" ? 0.22 : 0.06;
      smoothLevel += (targetLvl - smoothLevel) * 0.18;

      // 1. Deep cyber backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.65);
      bg.addColorStop(0, `${pal.primary}26`);
      bg.addColorStop(0.55, "#0d0d1a");
      bg.addColorStop(1, "#07070d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Flowing cyber perspective grid lines
      ctx.strokeStyle = "rgba(139, 92, 255, 0.11)";
      ctx.lineWidth = 1;
      const gridShift = (t * (cur === "speaking" ? 42 : cur === "thinking" ? 30 : 12)) % 28;
      for (let x = -28 + gridShift; x < w + 28; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 18; y < h; y += 26) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 3. Drifting data particles
      for (const st of stars) {
        st.x = (st.x + st.s * (cur === "speaking" ? 2.6 : 1)) % 1;
        ctx.fillStyle = `${pal.secondary}66`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Flowing neon energy ribbon across the stage (active during conversation)
      ctx.save();
      ctx.beginPath();
      const waveAmp = cur === "speaking" ? 12 + smoothLevel * 22 : cur === "listening" ? 9 : 4;
      for (let x = 0; x <= w; x += 6) {
        const norm = x / w;
        const env = Math.sin(norm * Math.PI);
        const y = h * 0.5 + Math.sin(x * 0.032 - t * 5.2) * waveAmp * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `${pal.primary}88`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      // Center companion character
      const cx = w * 0.5;
      const floatY = Math.sin(t * 2.4) * (cur === "speaking" ? 5 : 3);
      const cy = h * 0.5 + floatY;
      const r = Math.min(w, h) * 0.27;

      // 5. Listening / Speaking sonar shockwave rings
      if (cur === "listening" || cur === "speaking") {
        for (let i = 0; i < 2; i++) {
          const phase = (t * (cur === "speaking" ? 1.15 : 0.75) + i * 0.5) % 1;
          const rr = r * (1.25 + phase * 1.15);
          ctx.strokeStyle = pal.primary;
          ctx.globalAlpha = (1 - phase) * 0.42;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 6. Rotating hexagonal outer energy frame (mirrors rive/verse-companion/scene.rml)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (cur === "thinking" ? 1.8 : cur === "speaking" ? 0.9 : 0.35));
      ctx.beginPath();
      const hexR = r * (1.36 + smoothLevel * 0.16);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * hexR;
        const py = Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = pal.primary;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();

      // 7. Orbiting neural spark orbs during thinking/speaking
      const orbCount = cur === "thinking" ? 4 : 2;
      for (let i = 0; i < orbCount; i++) {
        const ang = t * (cur === "thinking" ? 3.2 : 1.4) + (i * Math.PI * 2) / orbCount;
        const ox = cx + Math.cos(ang) * r * 1.55;
        const oy = cy + Math.sin(ang) * r * 0.95;
        ctx.fillStyle = i % 2 === 0 ? pal.secondary : pal.primary;
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Companion core body
      ctx.save();
      const coreScale = 1 + smoothLevel * 0.1;
      ctx.translate(cx, cy);
      ctx.scale(coreScale, coreScale);

      const coreGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r * 1.1);
      coreGrad.addColorStop(0, "#272742");
      coreGrad.addColorStop(1, "#111120");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = pal.primary;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 9. Gaze-tracking blinking neon eyes
      const gazeX = pointerRef.current.active ? pointerRef.current.x * 5 : Math.sin(t * 0.9) * 2;
      const gazeY = pointerRef.current.active ? pointerRef.current.y * 3.5 : 0;
      const blinkCycle = t % 4.2;
      const blink = blinkCycle > 4.02 ? Math.abs(Math.cos(((blinkCycle - 4.02) / 0.18) * Math.PI)) : 1;
      const eyeH = Math.max(2, r * 0.34 * blink);
      const eyeW = r * 0.22;
      const eyeOffsetX = r * 0.34;
      const eyeY = -r * 0.1 + gazeY;

      ctx.fillStyle = pal.eye;
      ctx.shadowColor = pal.eye;
      ctx.shadowBlur = 10;
      for (const dir of [-1, 1]) {
        const ex = dir * eyeOffsetX + gazeX - eyeW / 2;
        const ey = eyeY - eyeH / 2;
        ctx.beginPath();
        ctx.roundRect(ex, ey, eyeW, eyeH, 4);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 10. Animated voice waveform mouth
      if (cur === "speaking") {
        const bars = 5;
        const spacing = r * 0.16;
        const startX = -((bars - 1) * spacing) / 2;
        ctx.fillStyle = pal.primary;
        for (let b = 0; b < bars; b++) {
          const bh = 4 + Math.abs(Math.sin(t * 14 + b * 1.1)) * (r * 0.42) * Math.max(0.4, smoothLevel * 1.4);
          ctx.beginPath();
          ctx.roundRect(startX + b * spacing - 2, r * 0.34 - bh / 2, 4, bh, 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = `${pal.eye}aa`;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(gazeX * 0.6, r * 0.26 + gazeY * 0.4, r * 0.22, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();

      // 11. Interactive click sparks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 0.03;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = sp.life;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.6 * sp.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [height]);

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
      active: true,
    };
  };

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pal = PALETTE[stateRef.current];
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 2.4;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color: i % 2 === 0 ? pal.primary : pal.secondary,
      });
    }
  };

  return (
    <div className={`game-stage-wrap state-${state}`} style={{ height }}>
      <canvas
        ref={canvasRef}
        className="game-stage-canvas"
        onMouseMove={onMove}
        onMouseLeave={() => {
          pointerRef.current.active = false;
        }}
        onClick={onClick}
        title="Interactive VERSE companion — click for spark burst"
      />
      {label && (
        <span className="game-stage-hud">
          <i className={`status-dot ${state === "speaking" || state === "listening" ? "live" : ""}`} />
          {label}
        </span>
      )}
    </div>
  );
}
