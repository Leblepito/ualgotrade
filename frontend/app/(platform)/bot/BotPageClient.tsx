"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { BotGrid } from "@/components/BotGrid";
import BotDashboard from "./BotDashboard";
import HedgeBotDetail from "@/components/HedgeBotDetail";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function BotPageClient() {
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const { isAdmin } = useUser();

  const botLabel = selectedBot === "hedge" ? "Hedge Bot" : "EW-SMC Trader";
  const botStatus = selectedBot === "ew-smc" || selectedBot === "hedge" ? "active" : "inactive";

  return (
    <div className="min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 pt-20 pb-12">
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <h1
            className="text-2xl font-bold font-display"
            style={{ color: "var(--u2-text-primary)" }}
          >
            Trading Bots
          </h1>
          <Badge variant="outline" className="text-xs">
            {botLabel}
          </Badge>
        </div>

        {/* Bot selector card */}
        <Card className="mb-6">
          <CardHeader className="border-b border-border/40 pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Bot Seçimi
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <BotGrid
              selectedBot={selectedBot}
              onSelect={setSelectedBot}
              isAdmin={isAdmin}
            />
          </CardContent>
        </Card>

        {/* Bot detail card */}
        {(selectedBot === "hedge" || selectedBot === "ew-smc") && (
          <Card>
            <CardHeader className="border-b border-border/40 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {botLabel} — Dashboard
                </CardTitle>
                <Badge
                  variant={botStatus === "active" ? "default" : "outline"}
                  className="text-[10px]"
                >
                  {botStatus === "active" ? "Aktif" : "Pasif"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {selectedBot === "hedge" ? (
                <HedgeBotDetail isAdmin={isAdmin} />
              ) : (
                <BotDashboard />
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
