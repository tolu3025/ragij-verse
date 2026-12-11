"use client";

import Link from "next/link";
import { TopBar, PathTheme } from "@/components/TopBar";
import { VerseCompanion } from "@/components/VerseCompanion";
import { GameIcon } from "@/components/GameIcon";

export default function ChatPage() {
  return (
    <PathTheme>
      <div className="shell chat-page-shell">
        <TopBar />

        <main className="chat-page-main">
          <div className="chat-page-bar">
            <Link href="/verse" className="btn ghost sm">
              <GameIcon name="fa-arrow-left" /> Missions
            </Link>
            <span className="muted" style={{ fontSize: 12 }}>
              Text · Photos · WhatsApp Voice Notes · Quote &amp; Reply
            </span>
          </div>

          <VerseCompanion
            mode="page"
            title="Online · text, photo, VN or live call"
            quickPrompts={[
              "Walk me through today's challenge",
              "Show me how load balancers work visually",
              "Test me with a 10-question CBT",
              "Review a screenshot I'm about to send",
            ]}
          />
        </main>
      </div>
    </PathTheme>
  );
}
