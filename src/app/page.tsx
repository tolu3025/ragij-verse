"use client";

import Link from "next/link";
import { TopBar, PathTheme } from "@/components/TopBar";
import { VerseOrb } from "@/components/VerseOrb";
import { GameIcon } from "@/components/GameIcon";
import { useVerseState } from "@/lib/store";
import { PATHS } from "@/lib/quiz";

export default function HomePage() {
  const [s] = useVerseState();
  const returning = !!s?.profile;
  const path = s?.profile ? PATHS[s.profile.path] : null;

  return (
    <PathTheme>
      <div className="shell">
        <TopBar />
        <main className="hero">
          <div>
            <div className="eyebrow">VERSE BY RAGIH · PROTOTYPE</div>
            <h1 className="h1">
              Have you met <span style={{ color: "var(--amber)" }}>VERSE</span>?
            </h1>
            <p className="lead">
              Not another six-hour course you’ll abandon on day three. VERSE is a voice-first AI companion that figures
              out how you think, throws you into five-minute missions, and helps you build real things.
            </p>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 28 }}>
              {returning ? (
                <>
                  <Link href="/verse" className="btn path">
                    Continue as {s.profile!.nickname} <GameIcon name="fa-arrow-right" />
                  </Link>
                  <Link href="/quiz" className="btn ghost">
                    Retake mini quiz
                  </Link>
                </>
              ) : (
                <Link href="/quiz" className="btn">
                  Take the 60-second quiz <GameIcon name="fa-arrow-right" />
                </Link>
              )}
            </div>

            {returning && path && (
              <p className="muted" style={{ marginTop: 14, fontSize: 14 }}>
                Your path: <GameIcon name={path.icon} color={path.color} glow />{" "}
                <b style={{ color: "var(--text)" }}>{path.name}</b> ({path.field}) · {s.xp} XP
              </p>
            )}

            <div className="chips">
              <span className="chip"><GameIcon name="fa-microphone" color="var(--violet)" /> Realtime voice companion</span>
              <span className="chip"><GameIcon name="fa-bolt" color="var(--amber)" /> 5-minute missions, not lectures</span>
              <span className="chip"><GameIcon name="fa-brain" color="var(--sky)" /> Remembers where you stopped</span>
              <span className="chip"><GameIcon name="fa-rocket" color="var(--mint)" /> Ship real projects in-browser</span>
            </div>

            <div className="loop">
              <span>
                <b>DISCOVER</b> <GameIcon name="fa-arrow-right" /> <b>PLAY</b> <GameIcon name="fa-arrow-right" />{" "}
                <b>LEARN</b> <GameIcon name="fa-arrow-right" /> <b>CREATE</b> <GameIcon name="fa-arrow-right" />{" "}
                <b>RETURN</b>
              </span>
            </div>
          </div>

          <div style={{ display: "grid", placeItems: "center", gap: 20 }}>
            <VerseOrb state="idle" size={210} />
            <div className="hero-quote" style={{ textAlign: "center", maxWidth: 320 }}>
              “You told me you want to build things. Let’s see what you can create in five minutes.”
            </div>
          </div>
        </main>
      </div>
    </PathTheme>
  );
}
