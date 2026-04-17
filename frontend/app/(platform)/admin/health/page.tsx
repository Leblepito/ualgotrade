"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { GlassCard } from "../../bot/components/VisualExtensions";
import { fetcher } from "@/lib/fetcher";
import { Skeleton } from "@/components/ui/skeleton";

interface HealthData {
  status: string;
  timestamp: string;
  environment: string;
  version: string;
  components: Record<string, string>;
  metrics?: {
    avg_latency_ms: number;
    websocket_clients: number;
    memory_usage_mb: number;
  };
}

export default function AdminHealthPage() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        // This endpoint will be added to the AI Engine next
        const res = await fetcher<HealthData>("/api/health/snapshot");
        setData(res);
        setError(null);
      } catch (err) {
        setError("AI Engine health endpoint not reachable");
      } finally {
        setLoading(false);
      }
    };

    fetchHealth();
    const iv = setInterval(fetchHealth, 5000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="min-h-screen bg-[#020617] text-white">
      <Navbar />
      <main className="max-w-[1200px] mx-auto px-6 py-12">
        <header className="mb-10">
          <h1 className="text-3xl font-black font-display tracking-tighter mb-2">SYSTEM VITALS</h1>
          <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">KingGemini Observability Terminal</p>
        </header>

        {loading && !data ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 rounded-2xl bg-white/5" />)}
          </div>
        ) : error ? (
          <div className="p-10 border-2 border-red-500/20 bg-red-500/5 rounded-2xl text-center">
            <p className="text-red-400 font-bold">{error}</p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Top Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <GlassCard className="p-6" glowColor="green">
                <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">Engine Status</p>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
                  <span className="text-2xl font-black text-white">{data?.status.toUpperCase()}</span>
                </div>
              </GlassCard>
              <GlassCard className="p-6" glowColor="cyan">
                <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">Version</p>
                <span className="text-2xl font-black text-white">{data?.version}</span>
              </GlassCard>
              <GlassCard className="p-6" glowColor="purple">
                <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">Environment</p>
                <span className="text-2xl font-black text-white">{data?.environment.toUpperCase()}</span>
              </GlassCard>
              <GlassCard className="p-6" glowColor="red">
                <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">Active WS Clients</p>
                <span className="text-2xl font-black text-white">{data?.metrics?.websocket_clients ?? 0}</span>
              </GlassCard>
            </div>

            {/* Component Matrix */}
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-12 mb-4">Component Matrix</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data && Object.entries(data.components).map(([name, status]) => (
                <div key={name} className="flex items-center justify-between p-4 rounded-xl border border-white/[0.05] bg-white/[0.02]">
                  <span className="text-sm font-medium text-slate-300 capitalize">{name.replace("_", " ")}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${status === "ok" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-red-500/10 text-red-500"}`}>
                    {status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
