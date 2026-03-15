"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { useUser } from "@/hooks/useUser";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";
import HedgeBotDetail from "@/components/HedgeBotDetail";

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
          {selectedBot === "hedge" ? (
            <HedgeBotDetail isAdmin={isAdmin} />
          ) : selectedBot === "ew-smc" ? (
            <BotDashboard />
          ) : null}
        </div>
      </main>
    </div>
  );
}
