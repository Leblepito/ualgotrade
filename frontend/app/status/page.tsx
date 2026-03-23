"use client";

import { useEffect, useState } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";

type ServiceStatus = "operational" | "checking" | "down";

interface ServiceCheck {
  name: string;
  status: ServiceStatus;
  latency?: number;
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

export default function StatusPage() {
  const [services, setServices] = useState<ServiceCheck[]>([
    { name: "Frontend", status: "operational" },
    { name: "Backend API", status: "checking" },
    { name: "AI Engine", status: "checking" },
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
          next[index] = { name, status: res.ok ? "operational" : "down", latency };
          return next;
        });
      } catch {
        setServices((prev) => {
          const next = [...prev];
          next[index] = { name, status: "down" };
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

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />
      <main className="flex-grow py-16 px-4">
        <div className="mx-auto max-w-2xl">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold font-display text-white mb-2">System Status</h1>
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium"
              style={{
                background: allUp ? "rgba(34,197,94,0.1)" : "rgba(245,158,11,0.1)",
                border: `1px solid ${allUp ? "rgba(34,197,94,0.2)" : "rgba(245,158,11,0.2)"}`,
                color: allUp ? "#22c55e" : "#f59e0b",
              }}>
              <StatusDot status={allUp ? "operational" : "checking"} />
              {allUp ? "All Systems Operational" : "Checking Services..."}
            </div>
          </div>

          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--u2-border-subtle)" }}>
            {services.map((s, i) => (
              <div
                key={s.name}
                className="flex items-center justify-between px-5 py-4"
                style={{
                  background: "var(--u2-surface-raised)",
                  borderTop: i > 0 ? "1px solid var(--u2-border-subtle)" : undefined,
                }}
              >
                <div className="flex items-center gap-3">
                  <StatusDot status={s.status} />
                  <span className="text-sm font-medium text-white">{s.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  {s.latency !== undefined && (
                    <span className="text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                      {s.latency}ms
                    </span>
                  )}
                  <span className="text-xs font-medium capitalize" style={{
                    color: s.status === "operational" ? "#22c55e" : s.status === "checking" ? "#f59e0b" : "#ef4444",
                  }}>
                    {s.status}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs mt-6" style={{ color: "var(--u2-text-muted)" }}>
            Auto-refreshes every 30 seconds
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
