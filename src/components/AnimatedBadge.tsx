"use client";

import { GameIcon } from "./GameIcon";

/**
 * Animated holographic gaming badge (mirrors rive/verse-badge/scene.rml).
 * Earned badges feature a rotating neon energy halo, metallic sheen sweep,
 * and glowing Font Awesome trophy icon.
 */
export function AnimatedBadge({
  name,
  earned = true,
  size = "md",
  icon = "fa-trophy",
}: {
  name: string;
  earned?: boolean;
  size?: "sm" | "md" | "lg";
  icon?: string;
}) {
  return (
    <span className={`holo-badge size-${size} ${earned ? "earned" : "locked"}`} title={earned ? `Unlocked: ${name}` : `Locked badge: ${name}`}>
      <span className="holo-emblem">
        <GameIcon name={earned ? icon : "fa-lock"} color={earned ? "var(--amber)" : undefined} glow={earned} />
      </span>
      <span className="holo-name">{name}</span>
      {earned && <span className="holo-sheen" aria-hidden="true" />}
    </span>
  );
}
