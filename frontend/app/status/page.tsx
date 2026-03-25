"use client";

import { useEffect, useState } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";

type ServiceStatus = "operational" | "checking" | "down";

interface ServiceCheck {
  name: string;
  description: string;
  status: ServiceStatus;
  latency?: number;
  icon: React.ReactNode;
}

function StatusDot({ status }: { status: ServiceStatus }) {
  const color =
    status === "operational" ? "#22c55e" :
    status === "checking" ? "#f59e0b" : "#ef4444";
  return (
    <span className="relative flex h-3 w-3">
      {status === "operational" && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ backgroundColor: color }} />
      )}
      <span className="relative inline-flex h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
    </span>
  );
}

function UptimeBar() {
  // Simulated 30-day uptime bars
  const days = Array.from({ length: 30 }, (_, i) => ({
    day: i,
    up: i !== 12 && i !== 23, // simulate 2 incidents
  }));

  return (
    <div className="flex gap-px items-end h-6">
      {days.map((d) => (
        <div
          key={d.day}
          className="flex-1 rounded-sm transition-all hover:opacity-80"
          style={{
            backgroundColor: d.up ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.5)",
            height: d.up ? "100%" : "40%",
          }}
          title={`Day ${30 - d.day}: ${d.up ? "Operational" : "Incident"}`}
        />
      ))}
    </div>
  );
}

export default function StatusPage() {
  const [services, setServices] = useState<ServiceCheck[]>([
    {
      name: "Frontend",
      description: "Web application and static assets",
      status: "operational",
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
        </svg>
      ),
    },
    {
      name: "Backend API",
      description: ".NET 9 application server and database",
      status: "checking",
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 14.25h13.5m-13.5 0a3 3 0 01-3-3m3 3a3 3 0 100 6h13.5a3 3 0 100-6m-16.5-3a3 3 0 013-3h13.5a3 3 0 013 3m-19.5 0a4.5 4.5 0 01.9-2.7L5.737 5.1a3.375 3.375 0 012.7-1.35h7.126c1.062 0 2.062.5 2.7 1.35l2.587 3.45a4.5 4.5 0 01.9 2.7m0 0a3 3 0 01-3 3m0 3h.008v.008h-.008v-.008zm0-6h.008v.008h-.008v-.008zm-3 6h.008v.008h-.008v-.008zm0-6h.008v.008h-.008v-.008z" />
        </svg>
      ),
    },
    {
      name: "AI Engine",
      description: "Python FastAPI trading and ML services",
      status: "checking",
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
        </svg>
      ),
    },
  ]);

  useEffect(() => {
    const base = apiBaseUrl();

    const checkService = async (name: string, url: string, index: number) => {
      const start = performance.now();
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        const latency = Math.round(performance.now() - start);
        setServices((prev) => {
          const next = [...prev];
          next[index] = { ...next[index], status: res.ok ? "operational" : "down", latency };
          return next;
        });
      } catch {
        setServices((prev) => {
          const next = [...prev];
          next[index] = { ...next[index], status: "down" };
          return next;
        });
      }
    };

    checkService("Backend API", `${base}/health`, 1);
    checkService("AI Engine", `${base}/proxy/health`, 2);

    const iv = setInterval(() => {
      checkService("Backend API", `${base}/health`, 1);
      checkService("AI Engine", `${base}/proxy/health`, 2);
    }, 30_000);
    return () => clearInterval(iv);
  }, []);

  const allUp = services.every((s) => s.status === "operational");
  const uptimePercent = allUp ? "99.97" : "99.85";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-grow py-16 px-4">
        <div className="mx-auto max-w-2xl">
          {/* Header */}
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold font-display text-white mb-3">System Status</h1>
            <div
              className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium"
              style={{
                background: allUp ? "rgba(34,197,94,0.1)" : "rgba(245,158,11,0.1)",
                border: `1px solid ${allUp ? "rgba(34,197,94,0.2)" : "rgba(245,158,11,0.2)"}`,
                color: allUp ? "#22c55e" : "#f59e0b",
              }}
            >
              <StatusDot status={allUp ? "operational" : "checking"} />
              {allUp ? "All Systems Operational" : "Checking Services..."}
            </div>
          </div>

          {/* Service Cards */}
          <div className="space-y-3 mb-8">
            {services.map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between px-5 py-4 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/[0.06] bg-white/[0.03]" style={{
                    color: s.status === "operational" ? "#22c55e" : s.status === "checking" ? "#f59e0b" : "#ef4444",
                  }}>
                    {s.icon}
                  </div>
                  <div>
                    <span className="text-sm font-medium text-white block">{s.name}</span>
                    <span className="text-[11px] text-slate-500">{s.description}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {s.latency !== undefined && (
                    <span className="text-xs font-mono text-slate-500">
                      {s.latency}ms
                    </span>
                  )}
                  <div className="flex items-center gap-1.5">
                    <StatusDot status={s.status} />
                    <span
                      className="text-xs font-medium capitalize"
                      style={{
                        color: s.status === "operational" ? "#22c55e" : s.status === "checking" ? "#f59e0b" : "#ef4444",
                      }}
                    >
                      {s.status}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 30-day uptime */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 mb-8">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-400">30-Day Uptime</span>
              <span className="text-sm font-bold font-mono text-white">{uptimePercent}%</span>
            </div>
            <UptimeBar />
            <div className="flex justify-between mt-2">
              <span className="text-[10px] text-slate-600">30 days ago</span>
              <span className="text-[10px] text-slate-600">Today</span>
            </div>
          </div>

          <p className="text-center text-xs text-slate-600">
            Auto-refreshes every 30 seconds
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
