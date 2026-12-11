"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GameIcon } from "./GameIcon";
import { RagihLogoMark } from "./RagihLogo";
import { PATHS } from "@/lib/quiz";
import { levelFor, useVerseState } from "@/lib/store";

export function TopBar() {
  const [s] = useVerseState();
  const [logoPulse, setLogoPulse] = useState(0);
  const pathname = usePathname();
  const lvl = levelFor(s?.xp ?? 0);
  const color = s?.profile ? PATHS[s.profile.path].color : undefined;

  return (
    <header className="topbar" style={color ? ({ ["--path" as string]: color } as React.CSSProperties) : undefined}>
      <Link
        href={s?.profile ? "/verse" : "/"}
        className="brand"
        onPointerDown={() => setLogoPulse((n) => n + 1)}
        onMouseEnter={() => setLogoPulse((n) => n + 1)}
      >
        <RagihLogoMark size={30} interactive={false} triggerCount={logoPulse} />
        <span>
          VERSE <small>by RAGIH</small>
        </span>
      </Link>
      {s?.profile && (
        <nav className="nav">
          <Link href="/verse" className={pathname === "/verse" ? "on" : ""}>
            <GameIcon name="fa-compass" /> Today
          </Link>
          <Link href="/chat" className={pathname === "/chat" ? "on" : ""}>
            <GameIcon name="fa-comments" /> Chat
          </Link>
          <Link href="/projects" className={`hide-sm ${pathname === "/projects" ? "on" : ""}`}>
            <GameIcon name="fa-rocket" /> Projects
          </Link>
          <Link href="/community" className={`hide-sm ${pathname === "/community" ? "on" : ""}`}>
            <GameIcon name="fa-users" /> Community
          </Link>
          <Link href="/cbt" className={pathname === "/cbt" ? "on" : ""}>
            <GameIcon name="fa-clipboard-check" /> CBT
          </Link>
          <Link href="/me" className={pathname === "/me" ? "on" : ""}>
            <GameIcon name="fa-user-astronaut" /> Account
          </Link>
          <div className="xp-chip" title={`${s.xp} XP`}>
            <span className="lvl">{lvl.level}</span>
            <span>{lvl.name}</span>
            <span className="xp-bar">
              <i style={{ width: `${Math.round(lvl.pct * 100)}%` }} />
            </span>
          </div>
        </nav>
      )}
    </header>
  );
}

/** Applies the learner's path colour to everything inside. */
export function PathTheme({ children }: { children: React.ReactNode }) {
  const [s] = useVerseState();
  const color = s?.profile ? PATHS[s.profile.path].color : undefined;
  return <div style={color ? ({ ["--path" as string]: color } as React.CSSProperties) : undefined}>{children}</div>;
}
