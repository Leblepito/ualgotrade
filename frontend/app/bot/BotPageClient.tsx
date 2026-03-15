"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { useUser } from "@/hooks/useUser";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";

export default function BotPageClient() {
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const { isAdmin } = useUser();

  return (
    <div className="min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 pt-20 pb-12">
        <h1
          className="text-2xl font-bold font-display mb-6"
          style={{ color: "var(--u2-text-primary)" }}
        >
          Trading Bots
        </h1>

        <BotGrid
          selectedBot={selectedBot}
          onSelect={setSelectedBot}
          isAdmin={isAdmin}
        />

        <div className="mt-8">
          {selectedBot === "ew-smc" ? (
            <BotDashboard />
          ) : (
            <div
              className="rounded-lg p-8 text-center"
              style={{
                background: "var(--u2-surface-raised)",
                border: "1px solid var(--u2-border-subtle)",
              }}
            >
              <div className="text-4xl mb-4">{"\uD83D\uDEE1\uFE0F"}</div>
              <h2
                className="text-lg font-bold font-display mb-2"
                style={{ color: "var(--u2-text-primary)" }}
              >
                Hedge Bot
              </h2>
              <p style={{ color: "var(--u2-text-muted)" }}>
                Funding rate arbitrage dashboard coming soon. Bot is running in
                the background.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
