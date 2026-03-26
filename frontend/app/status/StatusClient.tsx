"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import {
  Globe,
  Server,
  BrainCircuit,
  Radio,
  Database,
  BarChart3,
} from "lucide-react";

const Footer = dynamic(
  () => import("@/components/Footer").then((m) => m.Footer),
  { ssr: true },
);

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type ServiceStatusType = "operational" | "degraded" | "outage";

interface ServiceInfo {
  name: string;
  status: ServiceStatusType;
  uptime: string;
  responseTime: string;
  icon: typeof Globe;
  uptimeDays: boolean[]; // true = up for last 7 days
}

interface IncidentDay {
  dayIndex: number; // 0 = 30 days ago, 29 = today
  status: "ok" | "degraded" | "outage";
  date: string;
  description: string;
}

/* ------------------------------------------------------------------ */
/*  Static Data                                                        */
/* ------------------------------------------------------------------ */

const SERVICES: ServiceInfo[] = [
  {
    name: "Frontend",
    status: "operational",
    uptime: "99.99%",
    responseTime: "45ms",
    icon: Globe,
    uptimeDays: [true, true, true, true, true, true, true],
  },
  {
    name: "Backend API",
    status: "operational",
    uptime: "99.97%",
    responseTime: "120ms",
    icon: Server,
    uptimeDays: [true, true, true, true, true, true, true],
  },
  {
    name: "AI Engine",
    status: "operational",
    uptime: "99.95%",
    responseTime: "340ms",
    icon: BrainCircuit,
    uptimeDays: [true, true, true, true, true, true, true],
  },
  {
    name: "WebSocket",
    status: "operational",
    uptime: "99.98%",
    responseTime: "12ms",
    icon: Radio,
    uptimeDays: [true, true, true, true, true, true, true],
  },
  {
    name: "Database",
    status: "operational",
    uptime: "99.99%",
    responseTime: "8ms",
    icon: Database,
    uptimeDays: [true, true, true, true, true, true, true],
  },
  {
    name: "Binance Feed",
    status: "operational",
    uptime: "99.92%",
    responseTime: "85ms",
    icon: BarChart3,
    uptimeDays: [true, true, true, true, true, true, true],
  },
];

function generateIncidentDays(): IncidentDay[] {
  const today = new Date();
  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (29 - i));
    const dateStr = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    // Day index 12 and 24 have incidents (counting from 0 = 30 days ago)
    if (i === 12) {
      return {
        dayIndex: i,
        status: "degraded" as const,
        date: dateStr,
        description: "Elevated AI Engine latency",
      };
    }
    if (i === 24) {
      return {
        dayIndex: i,
        status: "degraded" as const,
        date: dateStr,
        description: "Brief WebSocket reconnect",
      };
    }
    return {
      dayIndex: i,
      status: "ok" as const,
      date: dateStr,
      description: "No incidents",
    };
  });
}

const INCIDENT_DAYS = generateIncidentDays();

/* ------------------------------------------------------------------ */
/*  Status Dot                                                         */
/* ------------------------------------------------------------------ */

function StatusDot({
  status,
  size = "md",
}: {
  status: ServiceStatusType;
  size?: "sm" | "md" | "lg";
}) {
  const colorMap: Record<ServiceStatusType, string> = {
    operational: "#00ff88",
    degraded: "#ffaa00",
    outage: "#ff3366",
  };
  const color = colorMap[status];
  const sizeMap = { sm: "h-2 w-2", md: "h-3 w-3", lg: "h-4 w-4" };

  return (
    <span className={`relative flex ${sizeMap[size]}`}>
      {status === "operational" && (
        <span
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
          style={{ backgroundColor: color }}
        />
      )}
      <span
        className={`relative inline-flex ${sizeMap[size]} rounded-full`}
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Service Card                                                       */
/* ------------------------------------------------------------------ */

function ServiceCard({ service }: { service: ServiceInfo }) {
  const statusLabelMap: Record<ServiceStatusType, string> = {
    operational: "Operational",
    degraded: "Degraded",
    outage: "Outage",
  };
  const statusColorMap: Record<ServiceStatusType, string> = {
    operational: "#00ff88",
    degraded: "#ffaa00",
    outage: "#ff3366",
  };

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 hover:bg-white/[0.03] transition-colors">
      {/* Top row: icon + name + status */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{
              background: `${statusColorMap[service.status]}08`,
              border: `1px solid ${statusColorMap[service.status]}20`,
            }}
          >
            <service.icon
              className="w-5 h-5"
              style={{ color: statusColorMap[service.status] }}
              strokeWidth={1.5}
            />
          </div>
          <span className="text-sm font-bold text-white/85 font-display">
            {service.name}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusDot status={service.status} />
          <span
            className="text-xs font-semibold"
            style={{ color: statusColorMap[service.status] }}
          >
            {statusLabelMap[service.status]}
          </span>
        </div>
      </div>

      {/* Metrics row */}
      <div className="flex items-center gap-4 mb-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.1em] text-white/25 block mb-0.5">
            Uptime
          </span>
          <span className="text-sm font-mono font-bold text-white/70">
            {service.uptime}
          </span>
        </div>
        <div className="w-px h-6 bg-white/[0.06]" />
        <div>
          <span className="text-[10px] uppercase tracking-[0.1em] text-white/25 block mb-0.5">
            Response
          </span>
          <span className="text-sm font-mono font-bold text-white/70">
            {service.responseTime}
          </span>
        </div>
      </div>

      {/* 7-day uptime bar */}
      <div>
        <span className="text-[10px] uppercase tracking-[0.1em] text-white/20 mb-1.5 block">
          Last 7 Days
        </span>
        <div className="flex gap-1">
          {service.uptimeDays.map((up, i) => (
            <div
              key={i}
              className="flex-1 h-2 rounded-full"
              style={{
                backgroundColor: up
                  ? "rgba(0, 255, 136, 0.35)"
                  : "rgba(255, 51, 102, 0.35)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Incident Heatmap                                                   */
/* ------------------------------------------------------------------ */

function IncidentHeatmap() {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const handleMouseEnter = useCallback((i: number) => setHoveredDay(i), []);
  const handleMouseLeave = useCallback(() => setHoveredDay(null), []);

  const statusColorMap: Record<string, string> = {
    ok: "rgba(0, 255, 136, 0.35)",
    degraded: "rgba(255, 170, 0, 0.5)",
    outage: "rgba(255, 51, 102, 0.5)",
  };

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-white/70 font-display">
          Incident History
        </h3>
        <span className="text-xs text-white/25">Last 30 Days</span>
      </div>

      {/* Heatmap squares */}
      <div className="relative">
        <div className="flex gap-[3px]">
          {INCIDENT_DAYS.map((day, i) => (
            <div
              key={i}
              className="flex-1 h-8 rounded-[3px] cursor-pointer transition-opacity hover:opacity-80"
              style={{ backgroundColor: statusColorMap[day.status] }}
              onMouseEnter={() => handleMouseEnter(i)}
              onMouseLeave={handleMouseLeave}
            />
          ))}
        </div>

        {/* Tooltip */}
        {hoveredDay !== null && (
          <div
            className="absolute -top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-2 rounded-lg border border-white/[0.1] bg-[#0a0a1a] text-center whitespace-nowrap pointer-events-none shadow-xl"
            style={{
              left: `${(hoveredDay / 29) * 100}%`,
              transform: `translateX(-50%)`,
            }}
          >
            <span className="text-[11px] font-semibold text-white/80 block">
              {INCIDENT_DAYS[hoveredDay].date}
            </span>
            <span
              className="text-[10px] block"
              style={{
                color:
                  INCIDENT_DAYS[hoveredDay].status === "ok"
                    ? "#00ff88"
                    : INCIDENT_DAYS[hoveredDay].status === "degraded"
                      ? "#ffaa00"
                      : "#ff3366",
              }}
            >
              {INCIDENT_DAYS[hoveredDay].description}
            </span>
          </div>
        )}
      </div>

      {/* Labels */}
      <div className="flex justify-between mt-2">
        <span className="text-[10px] text-white/20">30 days ago</span>
        <span className="text-[10px] text-white/20">Today</span>
      </div>

      {/* Summary */}
      <div className="mt-4 pt-4 border-t border-white/[0.04]">
        <p className="text-xs text-white/30 text-center">
          No major incidents in the last 30 days
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function StatusClient() {
  const allOperational = SERVICES.every((s) => s.status === "operational");
  const overallStatus: ServiceStatusType = allOperational
    ? "operational"
    : SERVICES.some((s) => s.status === "outage")
      ? "outage"
      : "degraded";

  const statusBannerMap: Record<
    ServiceStatusType,
    { label: string; color: string; bg: string; border: string }
  > = {
    operational: {
      label: "All Systems Operational",
      color: "#00ff88",
      bg: "rgba(0, 255, 136, 0.06)",
      border: "rgba(0, 255, 136, 0.15)",
    },
    degraded: {
      label: "Degraded Performance",
      color: "#ffaa00",
      bg: "rgba(255, 170, 0, 0.06)",
      border: "rgba(255, 170, 0, 0.15)",
    },
    outage: {
      label: "Service Outage",
      color: "#ff3366",
      bg: "rgba(255, 51, 102, 0.06)",
      border: "rgba(255, 51, 102, 0.15)",
    },
  };

  const banner = statusBannerMap[overallStatus];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--u2-hero-gradient-start, #050510)" }}
    >
      <Navbar />

      <main className="flex-grow py-16 sm:py-24 px-4">
        <div className="mx-auto max-w-4xl">
          {/* ═══════ HEADER + BANNER ═══════ */}
          <ScrollReveal>
            <div className="text-center mb-12">
              <h1 className="text-3xl sm:text-4xl font-display font-bold text-white mb-6 tracking-tight">
                System Status
              </h1>
              <div
                className="inline-flex items-center gap-3 rounded-full px-6 py-3 text-sm font-semibold"
                style={{
                  background: banner.bg,
                  border: `1px solid ${banner.border}`,
                  color: banner.color,
                }}
              >
                <StatusDot status={overallStatus} size="lg" />
                {banner.label}
              </div>
            </div>
          </ScrollReveal>

          {/* ═══════ SERVICE CARDS — 2x3 GRID ═══════ */}
          <ScrollReveal delay={100}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
              {SERVICES.map((service) => (
                <ServiceCard key={service.name} service={service} />
              ))}
            </div>
          </ScrollReveal>

          {/* ═══════ INCIDENT HEATMAP ═══════ */}
          <ScrollReveal delay={200}>
            <IncidentHeatmap />
          </ScrollReveal>

          {/* ═══════ OVERALL UPTIME ═══════ */}
          <ScrollReveal delay={300}>
            <div className="mt-8 text-center">
              <div className="inline-flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-6 py-4">
                <span className="text-xs uppercase tracking-[0.15em] text-white/30 font-semibold">
                  Overall Uptime (90 days)
                </span>
                <span className="text-lg font-mono font-bold text-[#00ff88]">
                  99.97%
                </span>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </main>

      <Footer />
    </div>
  );
}
