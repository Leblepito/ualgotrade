"use client";

/* ═══════════════════════════════════════════════════════════
   Agent Management — COWORK monitoring dashboard (mock data)
   ═══════════════════════════════════════════════════════════ */

type AgentRole = "CEO" | "Director" | "Worker" | "Support";
type AgentStatus = "online" | "busy" | "offline";

interface CoworkAgent {
  id: string;
  name: string;
  role: AgentRole;
  tier: string;
  status: AgentStatus;
  lastActivity: string;
  taskCount: number;
  completedToday: number;
  color: string;
  icon: string;
  description: string;
}

interface AgentEvent {
  id: string;
  agent: string;
  agentColor: string;
  eventType: "task_complete" | "task_start" | "status_change" | "message" | "error" | "thinking";
  timestamp: string;
  details: string;
}

/* ── Mock Data ── */

const MOCK_AGENTS: CoworkAgent[] = [
  {
    id: "ceo",
    name: "CEO",
    role: "CEO",
    tier: "CEO",
    status: "online",
    lastActivity: "2 min ago",
    taskCount: 12,
    completedToday: 8,
    color: "#ffaa00",
    icon: "👑",
    description: "Top-level orchestrator — delegates to all directors",
  },
  {
    id: "trade-master",
    name: "Trade Master",
    role: "Director",
    tier: "DIR",
    status: "busy",
    lastActivity: "Just now",
    taskCount: 31,
    completedToday: 18,
    color: "#00f0ff",
    icon: "📊",
    description: "Trading domain director — oversees Chart Eye, Risk Guard, Quant Brain",
  },
  {
    id: "chart-eye",
    name: "Chart Eye",
    role: "Worker",
    tier: "WRK",
    status: "busy",
    lastActivity: "30 sec ago",
    taskCount: 45,
    completedToday: 33,
    color: "#3b82f6",
    icon: "👁",
    description: "Real-time chart pattern recognition and indicator analysis",
  },
  {
    id: "risk-guard",
    name: "Risk Guard",
    role: "Worker",
    tier: "WRK",
    status: "online",
    lastActivity: "5 min ago",
    taskCount: 22,
    completedToday: 20,
    color: "#00ff88",
    icon: "🛡",
    description: "Position sizing, drawdown limits, kill switch management",
  },
  {
    id: "tech-lead",
    name: "Tech Lead",
    role: "Director",
    tier: "DIR",
    status: "online",
    lastActivity: "8 min ago",
    taskCount: 19,
    completedToday: 14,
    color: "#a855f7",
    icon: "💻",
    description: "Engineering director — oversees Full-Stack, Data Ops, Debugger",
  },
  {
    id: "full-stack",
    name: "Full-Stack",
    role: "Worker",
    tier: "WRK",
    status: "online",
    lastActivity: "12 min ago",
    taskCount: 38,
    completedToday: 29,
    color: "#06b6d4",
    icon: "⚡",
    description: "Frontend + backend feature development and bug fixes",
  },
  {
    id: "clinic-director",
    name: "Clinic Director",
    role: "Director",
    tier: "DIR",
    status: "online",
    lastActivity: "15 min ago",
    taskCount: 7,
    completedToday: 5,
    color: "#f43f5e",
    icon: "🏥",
    description: "Medical tourism domain — patient care workflows, partner clinics",
  },
  {
    id: "hotel-manager",
    name: "Hotel Manager",
    role: "Worker",
    tier: "WRK",
    status: "offline",
    lastActivity: "2 hr ago",
    taskCount: 4,
    completedToday: 3,
    color: "#f59e0b",
    icon: "🏨",
    description: "Hospitality ops — room bookings, guest concierge, travel planning",
  },
];

const MOCK_EVENTS: AgentEvent[] = [
  { id: "e1", agent: "Trade Master", agentColor: "#00f0ff", eventType: "task_start", timestamp: "14:32:01", details: "Started BTC Elliott Wave pattern scan — 4H timeframe" },
  { id: "e2", agent: "Chart Eye", agentColor: "#3b82f6", eventType: "task_complete", timestamp: "14:31:47", details: "Completed RSI divergence analysis — ETHUSDT, confidence 87%" },
  { id: "e3", agent: "CEO", agentColor: "#ffaa00", eventType: "message", timestamp: "14:31:12", details: "Delegated Q2 roadmap prioritization to Tech Lead" },
  { id: "e4", agent: "Risk Guard", agentColor: "#00ff88", eventType: "status_change", timestamp: "14:30:55", details: "Kill switch threshold updated — max drawdown set to 15%" },
  { id: "e5", agent: "Full-Stack", agentColor: "#06b6d4", eventType: "task_complete", timestamp: "14:29:33", details: "Merged admin audit log pagination — 15 files changed" },
  { id: "e6", agent: "Tech Lead", agentColor: "#a855f7", eventType: "thinking", timestamp: "14:28:11", details: "Evaluating Redis vs in-memory queue for signal fan-out" },
  { id: "e7", agent: "Chart Eye", agentColor: "#3b82f6", eventType: "task_start", timestamp: "14:27:44", details: "Initiated Bollinger Band squeeze detection — 15 pairs" },
  { id: "e8", agent: "Clinic Director", agentColor: "#f43f5e", eventType: "task_complete", timestamp: "14:26:20", details: "Updated partner clinic referral form — Turkish translation done" },
  { id: "e9", agent: "Risk Guard", agentColor: "#00ff88", eventType: "message", timestamp: "14:25:08", details: "Position sizing recalculated for SOLUSDT — 2% risk rule applied" },
  { id: "e10", agent: "Hotel Manager", agentColor: "#f59e0b", eventType: "status_change", timestamp: "12:14:30", details: "Agent went offline — scheduled maintenance window" },
];

/* ── Status Distribution ── */
const STATUS_DIST = { online: 5, busy: 2, offline: 1 };

/* ═══════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════════════ */

function StatusDot({ status }: { status: AgentStatus }) {
  const colors: Record<AgentStatus, string> = {
    online: "#00ff88",
    busy: "#ffaa00",
    offline: "#475569",
  };
  const isActive = status === "online" || status === "busy";
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {isActive && (
        <span
          className="absolute inset-0 rounded-full animate-ping opacity-60"
          style={{ backgroundColor: colors[status] }}
        />
      )}
      <span
        className="relative inline-flex h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: colors[status] }}
      />
    </span>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  const cfg: Record<AgentStatus, { label: string; cls: string }> = {
    online: { label: "Online", cls: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10" },
    busy: { label: "Busy", cls: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10" },
    offline: { label: "Offline", cls: "border-white/10 text-slate-500 bg-white/[0.02]" },
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg[status].cls}`}>
      <StatusDot status={status} />
      {cfg[status].label}
    </span>
  );
}

function RoleBadge({ role, tier }: { role: AgentRole; tier: string }) {
  const cfg: Record<AgentRole, string> = {
    CEO: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
    Director: "border-[#a855f7]/30 text-[#a855f7] bg-[#a855f7]/10",
    Worker: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
    Support: "border-white/10 text-slate-400",
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${cfg[role]}`}>
      {tier}
    </span>
  );
}

function EventTypeBadge({ type }: { type: AgentEvent["eventType"] }) {
  const cfg: Record<AgentEvent["eventType"], { label: string; color: string }> = {
    task_complete: { label: "Complete", color: "#00ff88" },
    task_start: { label: "Started", color: "#00f0ff" },
    status_change: { label: "Status", color: "#ffaa00" },
    message: { label: "Message", color: "#a855f7" },
    error: { label: "Error", color: "#ff3366" },
    thinking: { label: "Thinking", color: "#94a3b8" },
  };
  const c = cfg[type];
  return (
    <span
      className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0"
      style={{ color: c.color, borderColor: `${c.color}30`, backgroundColor: `${c.color}12` }}
    >
      {c.label}
    </span>
  );
}

function AgentCard({ agent }: { agent: CoworkAgent }) {
  const progress = agent.taskCount > 0 ? Math.round((agent.completedToday / agent.taskCount) * 100) : 0;

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg relative overflow-hidden"
      style={{
        background: "var(--u2-surface-raised)",
        border: "1px solid var(--u2-border-subtle)",
      }}
    >
      {/* Accent glow */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none rounded-xl"
        style={{ background: `radial-gradient(ellipse at top right, ${agent.color}, transparent 70%)` }}
      />

      {/* Header */}
      <div className="flex items-start justify-between relative z-10">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
            style={{ background: `${agent.color}18`, border: `1px solid ${agent.color}25` }}
          >
            {agent.icon}
          </div>
          <div>
            <div className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>
              {agent.name}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <RoleBadge role={agent.role} tier={agent.tier} />
            </div>
          </div>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      {/* Description */}
      <p className="text-[11px] leading-relaxed relative z-10 line-clamp-2" style={{ color: "var(--u2-text-muted)" }}>
        {agent.description}
      </p>

      {/* Metrics row */}
      <div className="grid grid-cols-2 gap-2 relative z-10">
        <div
          className="rounded-lg p-2.5"
          style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}
        >
          <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--u2-text-muted)" }}>
            Total Tasks
          </div>
          <div className="text-base font-bold font-mono" style={{ color: agent.color }}>
            {agent.taskCount}
          </div>
        </div>
        <div
          className="rounded-lg p-2.5"
          style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}
        >
          <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--u2-text-muted)" }}>
            Done Today
          </div>
          <div className="text-base font-bold font-mono text-[#00ff88]">
            {agent.completedToday}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative z-10">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>
            Progress
          </span>
          <span className="text-[10px] font-mono font-bold" style={{ color: agent.color }}>
            {progress}%
          </span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--u2-surface-overlay)" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${progress}%`, background: `linear-gradient(90deg, ${agent.color}, ${agent.color}99)` }}
          />
        </div>
      </div>

      {/* Last activity */}
      <div className="flex items-center gap-1.5 relative z-10 pt-1" style={{ borderTop: "1px solid var(--u2-border-subtle)" }}>
        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} style={{ color: "var(--u2-text-muted)" }}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
        </svg>
        <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
          Last active: {agent.lastActivity}
        </span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATUS DISTRIBUTION CHART (bar-based, no external lib)
   ═══════════════════════════════════════════════════════════ */

function StatusDistributionChart() {
  const total = STATUS_DIST.online + STATUS_DIST.busy + STATUS_DIST.offline;
  const bars = [
    { label: "Online", value: STATUS_DIST.online, color: "#00ff88" },
    { label: "Busy", value: STATUS_DIST.busy, color: "#ffaa00" },
    { label: "Offline", value: STATUS_DIST.offline, color: "#475569" },
  ];

  return (
    <div
      className="rounded-xl p-5"
      style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
    >
      <h2 className="text-xs font-semibold uppercase tracking-wider mb-5" style={{ color: "var(--u2-text-muted)" }}>
        Status Distribution
      </h2>

      {/* Visual stacked bar */}
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-5">
        {bars.map((b) => (
          <div
            key={b.label}
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${(b.value / total) * 100}%`, background: b.color }}
          />
        ))}
      </div>

      {/* Legend */}
      <div className="space-y-3">
        {bars.map((b) => {
          const pct = Math.round((b.value / total) * 100);
          return (
            <div key={b.label} className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: b.color }} />
              <span className="flex-1 text-xs" style={{ color: "var(--u2-text-secondary)" }}>
                {b.label}
              </span>
              <span className="text-xs font-mono font-bold" style={{ color: b.color }}>
                {b.value}
              </span>
              <span className="text-[10px] w-8 text-right" style={{ color: "var(--u2-text-muted)" }}>
                {pct}%
              </span>
            </div>
          );
        })}
      </div>

      {/* Total */}
      <div
        className="mt-4 pt-3 flex items-center justify-between"
        style={{ borderTop: "1px solid var(--u2-border-subtle)" }}
      >
        <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Total Agents</span>
        <span className="text-lg font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>
          {total}
        </span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN CLIENT COMPONENT
   ═══════════════════════════════════════════════════════════ */

export function AgentManagementClient() {
  const onlineCount = MOCK_AGENTS.filter((a) => a.status === "online").length;
  const busyCount = MOCK_AGENTS.filter((a) => a.status === "busy").length;
  const offlineCount = MOCK_AGENTS.filter((a) => a.status === "offline").length;
  const totalTasksCompleted = MOCK_AGENTS.reduce((s, a) => s + a.completedToday, 0);

  return (
    <div className="p-6 lg:p-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/20 bg-purple-500/5 px-3 py-1 text-[11px] font-semibold text-purple-400 mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-purple-400 animate-pulse" />
          COWORK Bridge
        </div>
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          Agent Management
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          COWORK agent monitoring — real-time status, task counts, event feed
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Online", value: onlineCount, sub: "active agents", accent: "#00ff88" },
          { label: "Busy", value: busyCount, sub: "processing tasks", accent: "#ffaa00" },
          { label: "Offline", value: offlineCount, sub: "unavailable", accent: "#475569" },
          { label: "Done Today", value: totalTasksCompleted, sub: "completed tasks", accent: "#00f0ff" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl p-5 flex flex-col gap-2 relative overflow-hidden"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <div
              className="absolute inset-0 opacity-[0.03] pointer-events-none"
              style={{ background: `radial-gradient(ellipse at top right, ${kpi.accent}, transparent 70%)` }}
            />
            <p className="text-xs font-semibold uppercase tracking-wider relative z-10" style={{ color: "var(--u2-text-muted)" }}>
              {kpi.label}
            </p>
            <p className="text-3xl font-bold font-mono relative z-10" style={{ color: kpi.accent }}>
              {kpi.value}
            </p>
            <p className="text-xs relative z-10" style={{ color: "var(--u2-text-muted)" }}>
              {kpi.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Agent Cards Grid + Status Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Agent cards — 3 cols */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
            Agent Roster
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {MOCK_AGENTS.map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </div>
        </div>

        {/* Status distribution — 1 col */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <StatusDistributionChart />

          {/* COWORK Connect button */}
          <div
            className="rounded-xl p-5 flex flex-col gap-3"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#a855f718", border: "1px solid #a855f725" }}>
                <svg className="w-4 h-4 text-[#a855f7]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: "var(--u2-text-primary)" }}>COWORK Bridge</p>
                <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>3D agent visualization</p>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--u2-text-muted)" }}>
              Live agent events stream to the COWORK 3D office visualization at ireska.com.
            </p>
            <button
              disabled
              className="w-full py-2 rounded-lg text-xs font-semibold border transition-colors opacity-40 cursor-not-allowed"
              style={{ borderColor: "#a855f730", color: "#a855f7", background: "#a855f710" }}
              title="COWORK bridge integration coming in Phase 5"
            >
              Connect to COWORK (Phase 5)
            </button>
          </div>
        </div>
      </div>

      {/* Recent Agent Events table */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--u2-text-muted)" }}>
          Recent Agent Events
        </h2>
        <div
          className="rounded-xl overflow-hidden"
          style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Agent</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Event Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Timestamp</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_EVENTS.map((evt, i) => (
                <tr
                  key={evt.id}
                  className="transition-colors hover:bg-[var(--u2-surface-overlay)]"
                  style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full flex-shrink-0"
                        style={{ background: evt.agentColor }}
                      />
                      <span className="text-xs font-medium" style={{ color: evt.agentColor }}>
                        {evt.agent}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <EventTypeBadge type={evt.eventType} />
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <span className="text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                      {evt.timestamp}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs" style={{ color: "var(--u2-text-secondary)" }}>
                      {evt.details}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] mt-2 text-center" style={{ color: "var(--u2-text-muted)" }}>
          Showing mock data — live feed available when COWORK Bridge is connected
        </p>
      </div>
    </div>
  );
}
