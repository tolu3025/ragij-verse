"use client";

/**
 * Reusable gamified Font Awesome 6 icon component.
 * Pass any FA solid icon class name (e.g. "fa-trophy", "fa-shield-halved", "fa-robot").
 */
export function GameIcon({
  name,
  color,
  size,
  glow,
  badge,
  className = "",
}: {
  name: string;
  color?: string;
  size?: number;
  glow?: boolean;
  /** Wraps the icon in a sleek glowing gamified squircle badge. */
  badge?: boolean;
  className?: string;
}) {
  const faClass = name.startsWith("fa-") ? `fa-solid ${name}` : name;

  if (badge) {
    return (
      <span
        className={`game-icon-badge ${className}`}
        style={{
          color: color ?? "var(--path)",
          ...(size ? { width: size, height: size, fontSize: Math.round(size * 0.48) } : {}),
        }}
        aria-hidden="true"
      >
        <i className={faClass} />
      </span>
    );
  }

  return (
    <i
      className={`${faClass} game-icon ${glow ? "is-glow" : ""} ${className}`}
      style={{
        ...(color ? { color } : {}),
        ...(size ? { fontSize: size } : {}),
      }}
      aria-hidden="true"
    />
  );
}
