"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/cn";
import { Navbar } from "@/components/layout/Navbar";

/* ═══════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════ */

type AgentStatus = "working" | "idle" | "thinking" | "offline";

interface AgentTask {
  id: string;
  subject: string;
  status: "pending" | "in_progress" | "completed";
  owner?: string;
}

interface ActivityEntry {
  id: string;
  agentId: string;
  message: string;
  timestamp: Date;
  type: "task_complete" | "task_start" | "message" | "thinking" | "error";
}

interface ChatMessage {
  id: string;
  from: "user" | "agent";
  text: string;
  timestamp: Date;
}

interface Agent {
  id: string;
  name: string;
  nameTr: string;
  color: string;
  colorMuted: string;
  glowColor: string;
  icon: string;
  status: AgentStatus;
  currentTask: string;
  completedTasks: number;
  totalTasks: number;
  messages: ChatMessage[];
}

/* ═══════════════════════════════════════════════════════════
   MOCK DATA — replace with real WebSocket feeds
   ═══════════════════════════════════════════════════════════ */

const INITIAL_AGENTS: Agent[] = [
  {
    id: "trading-core",
    name: "Trading Core",
    nameTr: "İşlem Çekirdeği",
    color: "#3b82f6",
    colorMuted: "rgba(59, 130, 246, 0.12)",
    glowColor: "rgba(59, 130, 246, 0.4)",
    icon: "⚡",
    status: "working",
    currentTask: "Signal strength heatmap ekleniyor",
    completedTasks: 2,
    totalTasks: 8,
    messages: [],
  },
  {
    id: "education-games",
    name: "Education & Games",
    nameTr: "Eğitim & Oyunlar",
    color: "#34d399",
    colorMuted: "rgba(52, 211, 153, 0.12)",
    glowColor: "rgba(52, 211, 153, 0.4)",
    icon: "🎓",
    status: "working",
    currentTask: "Kids curriculum genişletiliyor",
    completedTasks: 1,
    totalTasks: 7,
    messages: [],
  },
  {
    id: "marketing-social",
    name: "Marketing & Social",
    nameTr: "Pazarlama & Sosyal",
    color: "#f59e0b",
    colorMuted: "rgba(245, 158, 11, 0.12)",
    glowColor: "rgba(245, 158, 11, 0.4)",
    icon: "📢",
    status: "thinking",
    currentTask: "Blog social CTA bileşeni tasarlanıyor",
    completedTasks: 2,
    totalTasks: 7,
    messages: [],
  },
  {
    id: "platform-infra",
    name: "Platform Infrastructure",
    nameTr: "Platform Altyapı",
    color: "#a855f7",
    colorMuted: "rgba(168, 85, 247, 0.12)",
    glowColor: "rgba(168, 85, 247, 0.4)",
    icon: "🏗️",
    status: "working",
    currentTask: "Admin cockpit backend endpoint'leri",
    completedTasks: 0,
    totalTasks: 6,
    messages: [],
  },
];

const INITIAL_TASKS: AgentTask[] = [
  { id: "13", subject: "Signal Terminal'e sinyal gücü ısı haritası ekle", status: "in_progress", owner: "trading-core" },
  { id: "14", subject: "BotDashboard'a kill switch durum banner'ı ekle", status: "pending", owner: "trading-core" },
  { id: "16", subject: "Performance Dashboard'a Profit Factor ve Calmar Ratio ekle", status: "pending", owner: "trading-core" },
  { id: "18", subject: "Backtest Engine'e strateji karşılaştırma modu ekle", status: "pending", owner: "trading-core" },
  { id: "20", subject: "IndicatorsClient'a favori ve son kullanılan listesi ekle", status: "pending", owner: "trading-core" },
  { id: "21", subject: "AlphaScout sinyal çıktısına duyarlılık momentum grafiği ekle", status: "pending", owner: "trading-core" },
  { id: "15", subject: "Kids müfredatı genişlet: 5 yeni iki dilli SMC slaytı", status: "in_progress", owner: "education-games" },
  { id: "9", subject: "Eğitim sayfalarına Dr. Wave AI Tutor sohbet paneli ekle", status: "pending", owner: "education-games" },
  { id: "12", subject: "Eğitim hub'ına XP skor tablosu ve ilerleme panosu ekle", status: "pending", owner: "education-games" },
  { id: "17", subject: "Oyun hub sayfasını canlı oyuncu sayısıyla parlat", status: "pending", owner: "education-games" },
  { id: "19", subject: "Okul müfredat sayfasına başarı rozet sistemi ekle", status: "pending", owner: "education-games" },
  { id: "22", subject: "Eğitim layout'una seri takipçisi ve günlük meydan okuma ekle", status: "pending", owner: "education-games" },
  { id: "11", subject: "Blog listesi için sosyal takip CTA bileşeni oluştur", status: "in_progress", owner: "marketing-social" },
  { id: "7", subject: "Admin pazarlama dashboard sayfası oluştur", status: "pending", owner: "marketing-social" },
  { id: "8", subject: "Pazarlama API sosyal medya döngüsü endpoint'i ekle", status: "pending", owner: "marketing-social" },
  { id: "10", subject: "Blog sayfalarına SEO yapılandırılmış veri (JSON-LD) ekle", status: "pending", owner: "marketing-social" },
  { id: "23", subject: "Admin cockpit backend endpoint'leri oluştur", status: "in_progress", owner: "platform-infra" },
  { id: "25", subject: "Ayarlar sayfası i18n düzelt + paylaşılan TypeScript türleri", status: "in_progress", owner: "platform-infra" },
  { id: "24", subject: "Admin cockpit frontend UI oluştur", status: "pending", owner: "platform-infra" },
  { id: "26", subject: "Marketplace satın alma akışını bağla", status: "pending", owner: "platform-infra" },
  { id: "27", subject: "Ayarlar stub'larını tamamla (bildirimler + API anahtarları)", status: "pending", owner: "platform-infra" },
  { id: "28", subject: "Auth güçlendirme: parola değiştirme + oturum yönetimi", status: "pending", owner: "platform-infra" },
];

const INITIAL_ACTIVITY: ActivityEntry[] = [
  { id: "a1", agentId: "trading-core", message: "Signal strength heatmap üzerinde çalışmaya başladı", timestamp: new Date(Date.now() - 180000), type: "task_start" },
  { id: "a2", agentId: "marketing-social", message: "Footer sosyal takip butonları tamamlandı ✓", timestamp: new Date(Date.now() - 120000), type: "task_complete" },
  { id: "a3", agentId: "education-games", message: "Kids müfredatı genişletme başladı", timestamp: new Date(Date.now() - 90000), type: "task_start" },
  { id: "a4", agentId: "platform-infra", message: "Plan onaylandı — backend + i18n paralel başlıyor", timestamp: new Date(Date.now() - 60000), type: "message" },
  { id: "a5", agentId: "marketing-social", message: "Blog social share sidebar düşünülüyor...", timestamp: new Date(Date.now() - 30000), type: "thinking" },
  { id: "a6", agentId: "platform-infra", message: "AdminController'a yeni endpoint'ler ekleniyor", timestamp: new Date(Date.now() - 10000), type: "task_start" },
];

/* ═══════════════════════════════════════════════════════════
   UTILITY
   ═══════════════════════════════════════════════════════════ */

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}sn önce`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}dk önce`;
  return `${Math.floor(minutes / 60)}sa önce`;
}

function statusLabel(s: AgentStatus): string {
  const map: Record<AgentStatus, string> = {
    working: "Çalışıyor",
    idle: "Boşta",
    thinking: "Düşünüyor",
    offline: "Çevrimdışı",
  };
  return map[s];
}

function taskStatusLabel(s: string): string {
  const map: Record<string, string> = {
    pending: "Bekliyor",
    in_progress: "Devam Ediyor",
    completed: "Tamamlandı",
  };
  return map[s] ?? s;
}

/* ═══════════════════════════════════════════════════════════
   THINKING BUBBLE
   ═══════════════════════════════════════════════════════════ */

function ThinkingBubble({ color }: { color: string }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ background: `${color}15` }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block w-2 h-2 rounded-full"
          style={{
            backgroundColor: color,
            animation: `thinking-bounce 1.4s ease-in-out ${i * 0.2}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATUS INDICATOR (breathing light)
   ═══════════════════════════════════════════════════════════ */

function StatusLight({ status, color }: { status: AgentStatus; color: string }) {
  const isActive = status === "working" || status === "thinking";
  return (
    <span className="relative flex h-3 w-3">
      {isActive && (
        <span
          className="absolute inset-0 rounded-full"
          style={{
            backgroundColor: color,
            animation: "status-ping 2s cubic-bezier(0, 0, 0.2, 1) infinite",
            opacity: 0.6,
          }}
        />
      )}
      <span
        className="relative inline-flex h-3 w-3 rounded-full"
        style={{
          backgroundColor: status === "offline" ? "#475569" : status === "idle" ? "#fbbf24" : color,
        }}
      />
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════
   PROGRESS RING (SVG circular progress)
   ═══════════════════════════════════════════════════════════ */

function ProgressRing({ completed, total, color, size = 48 }: { completed: number; total: number; color: string; size?: number }) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = total > 0 ? completed / total : 0;
  const offset = circumference * (1 - progress);

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-1000 ease-out"
      />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════
   AGENT CARD
   ═══════════════════════════════════════════════════════════ */

function AgentCard({
  agent,
  isSelected,
  onClick,
}: {
  agent: Agent;
  isSelected: boolean;
  onClick: () => void;
}) {
  const progress = agent.totalTasks > 0 ? (agent.completedTasks / agent.totalTasks) * 100 : 0;

  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative flex flex-col gap-4 rounded-2xl p-5 text-left transition-all duration-500",
        "border backdrop-blur-md cursor-pointer",
        "hover:scale-[1.02] hover:-translate-y-0.5",
        isSelected
          ? "border-opacity-60 shadow-2xl"
          : "border-white/[0.06] hover:border-white/[0.12]"
      )}
      style={{
        background: isSelected
          ? `linear-gradient(135deg, ${agent.colorMuted}, rgba(0,0,0,0.4))`
          : `linear-gradient(135deg, rgba(15,23,42,0.5), rgba(0,0,0,0.3))`,
        borderColor: isSelected ? agent.color : undefined,
        boxShadow: isSelected ? `0 0 40px ${agent.glowColor}, inset 0 1px 0 rgba(255,255,255,0.05)` : "inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      {/* Glow orb behind card */}
      <div
        className="absolute -top-12 -right-12 w-32 h-32 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 blur-3xl pointer-events-none"
        style={{ background: agent.glowColor }}
      />

      {/* Header row */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-11 h-11 rounded-xl text-xl"
            style={{ background: agent.colorMuted }}
          >
            {agent.icon}
          </div>
          <div>
            <div className="font-semibold text-sm text-white/90">{agent.nameTr}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <StatusLight status={agent.status} color={agent.color} />
              <span className="text-xs" style={{ color: agent.color }}>
                {statusLabel(agent.status)}
              </span>
            </div>
          </div>
        </div>

        <div className="relative">
          <ProgressRing completed={agent.completedTasks} total={agent.totalTasks} color={agent.color} />
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold text-white/70">
            {agent.completedTasks}/{agent.totalTasks}
          </span>
        </div>
      </div>

      {/* Current task */}
      <div className="relative z-10">
        <div className="text-[10px] uppercase tracking-widest text-white/30 mb-1.5 font-medium">Aktif Görev</div>
        <div className="text-xs text-white/60 leading-relaxed line-clamp-2">{agent.currentTask}</div>
      </div>

      {/* Thinking bubble or progress bar */}
      <div className="relative z-10">
        {agent.status === "thinking" ? (
          <ThinkingBubble color={agent.color} />
        ) : (
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
            <div
              className="h-full rounded-full transition-all duration-1000 ease-out"
              style={{
                width: `${progress}%`,
                background: `linear-gradient(90deg, ${agent.color}, ${agent.color}99)`,
                boxShadow: `0 0 8px ${agent.glowColor}`,
              }}
            />
          </div>
        )}
      </div>

      {/* Click hint */}
      <div className="absolute bottom-2 right-3 text-[10px] text-white/20 opacity-0 group-hover:opacity-100 transition-opacity">
        Tıkla → Sohbet
      </div>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   ACTIVITY FEED
   ═══════════════════════════════════════════════════════════ */

function ActivityFeed({ entries, agents }: { entries: ActivityEntry[]; agents: Agent[] }) {
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [entries.length]);

  const getColor = (agentId: string) =>
    agents.find((a) => a.id === agentId)?.color ?? "#64748b";

  const typeIcon: Record<string, string> = {
    task_complete: "✓",
    task_start: "▶",
    message: "◆",
    thinking: "◌",
    error: "✗",
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/[0.06]">
        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-xs font-semibold uppercase tracking-widest text-white/40">Canlı Aktivite</span>
      </div>
      <div ref={feedRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2 scrollbar-thin">
        {entries.map((entry) => (
          <div key={entry.id} className="flex items-start gap-2.5 group/entry">
            <span
              className="mt-1 text-xs font-mono shrink-0"
              style={{ color: getColor(entry.agentId) }}
            >
              {typeIcon[entry.type] ?? "◆"}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: getColor(entry.agentId) }}
                >
                  {agents.find((a) => a.id === entry.agentId)?.nameTr ?? entry.agentId}
                </span>
                <span className="text-[10px] text-white/20 font-mono">
                  {timeAgo(entry.timestamp)}
                </span>
              </div>
              <p className="text-xs text-white/50 leading-relaxed">{entry.message}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TASK BOARD
   ═══════════════════════════════════════════════════════════ */

function TaskBoard({
  tasks,
  agents,
  filter,
  onFilterChange,
}: {
  tasks: AgentTask[];
  agents: Agent[];
  filter: string;
  onFilterChange: (f: string) => void;
}) {
  const filtered = filter === "all" ? tasks : tasks.filter((t) => t.owner === filter);
  const getColor = (owner?: string) =>
    agents.find((a) => a.id === owner)?.color ?? "#64748b";

  const statusDot: Record<string, string> = {
    pending: "bg-white/20",
    in_progress: "bg-amber-400",
    completed: "bg-emerald-400",
  };

  return (
    <div className="flex flex-col h-full">
      {/* Filter tabs */}
      <div className="flex items-center gap-1 px-4 py-3 border-b border-white/[0.06] overflow-x-auto scrollbar-thin">
        <button
          onClick={() => onFilterChange("all")}
          className={cn(
            "px-3 py-1 rounded-lg text-[11px] font-medium transition-all shrink-0",
            filter === "all"
              ? "bg-white/10 text-white"
              : "text-white/40 hover:text-white/60 hover:bg-white/[0.04]"
          )}
        >
          Tümü ({tasks.length})
        </button>
        {agents.map((a) => (
          <button
            key={a.id}
            onClick={() => onFilterChange(a.id)}
            className={cn(
              "px-3 py-1 rounded-lg text-[11px] font-medium transition-all shrink-0 flex items-center gap-1.5",
              filter === a.id
                ? "text-white"
                : "text-white/40 hover:text-white/60 hover:bg-white/[0.04]"
            )}
            style={filter === a.id ? { background: `${a.color}20`, color: a.color } : undefined}
          >
            <span>{a.icon}</span>
            {a.nameTr}
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1 scrollbar-thin">
        {filtered.map((task) => (
          <div
            key={task.id}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.03] transition-colors group/task"
          >
            <span className={cn("w-2 h-2 rounded-full shrink-0", statusDot[task.status])} />
            <span className="flex-1 text-xs text-white/60 group-hover/task:text-white/80 transition-colors truncate">
              {task.subject}
            </span>
            <span
              className="text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                color: getColor(task.owner),
                background: `${getColor(task.owner)}15`,
              }}
            >
              {taskStatusLabel(task.status)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CHAT PANEL (slide-in sidebar)
   ═══════════════════════════════════════════════════════════ */

function ChatPanel({
  agent,
  onClose,
  onSend,
}: {
  agent: Agent;
  onClose: () => void;
  onSend: (text: string) => void;
}) {
  const [input, setInput] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [agent.messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim());
    setInput("");
  };

  return (
    <div
      className="fixed inset-y-0 right-0 w-full max-w-md z-50 flex flex-col border-l backdrop-blur-2xl"
      style={{
        background: `linear-gradient(180deg, ${agent.colorMuted}, rgba(0,0,0,0.95))`,
        borderColor: `${agent.color}30`,
        animation: "slide-in-right 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: `${agent.color}20` }}>
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-9 h-9 rounded-lg text-lg"
            style={{ background: agent.colorMuted }}
          >
            {agent.icon}
          </div>
          <div>
            <div className="font-semibold text-sm text-white/90">{agent.nameTr}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <StatusLight status={agent.status} color={agent.color} />
              <span className="text-[11px]" style={{ color: agent.color }}>
                {statusLabel(agent.status)}
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="flex items-center justify-center w-8 h-8 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-all"
        >
          ✕
        </button>
      </div>

      {/* Messages */}
      <div ref={chatRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3 scrollbar-thin">
        {agent.messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-12">
            <div className="text-4xl opacity-40">{agent.icon}</div>
            <p className="text-xs text-white/30 max-w-[200px]">
              {agent.nameTr} ile iletişim kurmak için bir mesaj gönderin
            </p>
          </div>
        )}
        {agent.messages.map((msg) => (
          <div
            key={msg.id}
            className={cn("flex", msg.from === "user" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed",
                msg.from === "user"
                  ? "rounded-br-md text-white/90"
                  : "rounded-bl-md text-white/70"
              )}
              style={{
                background:
                  msg.from === "user"
                    ? `${agent.color}30`
                    : "rgba(255,255,255,0.05)",
              }}
            >
              {msg.text}
              <div className="text-[10px] text-white/20 mt-1">{timeAgo(msg.timestamp)}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-4 py-3 border-t" style={{ borderColor: `${agent.color}15` }}>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Mesaj veya görev yaz..."
            className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white/80 placeholder:text-white/25 outline-none focus:border-opacity-40 transition-colors"
            style={{ borderColor: undefined }}
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="flex items-center justify-center w-10 h-10 rounded-xl text-white font-bold text-sm transition-all disabled:opacity-30 disabled:scale-95 hover:scale-105 active:scale-95"
            style={{ background: input.trim() ? agent.color : `${agent.color}40` }}
          >
            ↑
          </button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATS BAR
   ═══════════════════════════════════════════════════════════ */

function StatsBar({ agents, tasks }: { agents: Agent[]; tasks: AgentTask[] }) {
  const working = agents.filter((a) => a.status === "working" || a.status === "thinking").length;
  const completed = tasks.filter((t) => t.status === "completed").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const totalCompleted = agents.reduce((s, a) => s + a.completedTasks, 0);
  const totalTasks = agents.reduce((s, a) => s + a.totalTasks, 0);
  const overallProgress = totalTasks > 0 ? Math.round((totalCompleted / totalTasks) * 100) : 0;

  const stats = [
    { label: "Aktif Agent", value: `${working}/${agents.length}`, color: "#34d399" },
    { label: "Devam Eden", value: inProgress, color: "#fbbf24" },
    { label: "Tamamlanan", value: completed, color: "#06b6d4" },
    { label: "Toplam İlerleme", value: `%${overallProgress}`, color: "#a855f7" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className="flex items-center gap-3 rounded-xl px-4 py-3 border border-white/[0.06]"
          style={{ background: "rgba(15,23,42,0.4)" }}
        >
          <div className="w-1 h-8 rounded-full" style={{ background: s.color }} />
          <div>
            <div className="text-lg font-bold font-mono text-white/90">{s.value}</div>
            <div className="text-[10px] text-white/30 uppercase tracking-wider">{s.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN DASHBOARD
   ═══════════════════════════════════════════════════════════ */

export function AgentDashboard() {
  const [agents, setAgents] = useState(INITIAL_AGENTS);
  const [tasks] = useState(INITIAL_TASKS);
  const [activity, setActivity] = useState(INITIAL_ACTIVITY);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState("all");
  const [chatOpen, setChatOpen] = useState(false);

  const activeAgent = agents.find((a) => a.id === selectedAgent) ?? null;

  // Simulated live activity cycle
  useEffect(() => {
    const messages = [
      { agentId: "trading-core", message: "Heatmap renk gradyanları optimize ediliyor...", type: "thinking" as const },
      { agentId: "education-games", message: "Yeni SMC slaytları ekleniyor...", type: "task_start" as const },
      { agentId: "platform-infra", message: "DB migration hazırlanıyor...", type: "task_start" as const },
      { agentId: "marketing-social", message: "CTA bileşeni Figma'dan implemente ediliyor...", type: "task_start" as const },
      { agentId: "trading-core", message: "SignalTerminal.tsx güncellendi", type: "message" as const },
      { agentId: "platform-infra", message: "AdminController.cs endpoint'leri eklendi", type: "task_complete" as const },
    ];
    let idx = 0;

    const interval = setInterval(() => {
      const msg = messages[idx % messages.length];
      setActivity((prev) => [
        ...prev,
        {
          id: `live-${Date.now()}`,
          agentId: msg.agentId,
          message: msg.message,
          timestamp: new Date(),
          type: msg.type,
        },
      ]);
      idx++;
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  // Cycle agent statuses for demo
  useEffect(() => {
    const interval = setInterval(() => {
      setAgents((prev) =>
        prev.map((a) => {
          const rand = Math.random();
          if (rand < 0.15) return { ...a, status: "thinking" as AgentStatus };
          if (rand < 0.25) return { ...a, status: "idle" as AgentStatus };
          return { ...a, status: "working" as AgentStatus };
        })
      );
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  const handleCardClick = useCallback((agentId: string) => {
    setSelectedAgent(agentId);
    setChatOpen(true);
  }, []);

  const handleSendMessage = useCallback(
    (text: string) => {
      if (!selectedAgent) return;
      const msg: ChatMessage = {
        id: `msg-${Date.now()}`,
        from: "user",
        text,
        timestamp: new Date(),
      };
      setAgents((prev) =>
        prev.map((a) =>
          a.id === selectedAgent ? { ...a, messages: [...a.messages, msg] } : a
        )
      );
      // Simulate agent response after delay
      setTimeout(() => {
        const reply: ChatMessage = {
          id: `msg-${Date.now()}-reply`,
          from: "agent",
          text: `Anladım! "${text}" üzerinde çalışıyorum.`,
          timestamp: new Date(),
        };
        setAgents((prev) =>
          prev.map((a) =>
            a.id === selectedAgent ? { ...a, messages: [...a.messages, reply] } : a
          )
        );
      }, 1500);
    },
    [selectedAgent]
  );

  return (
    <div className="relative min-h-screen overflow-hidden">
      <Navbar />
      {/* ── Keyframe Animations ── */}
      <style>{`
        @keyframes thinking-bounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40% { transform: scale(1); opacity: 1; }
        }
        @keyframes status-ping {
          0% { transform: scale(1); opacity: 0.6; }
          75%, 100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes slide-in-right {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes scanline {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100vh); }
        }
        @keyframes grid-pulse {
          0%, 100% { opacity: 0.03; }
          50% { opacity: 0.06; }
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .scrollbar-thin::-webkit-scrollbar { width: 4px; }
        .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 4px; }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }
      `}</style>

      {/* ── Background: Hexagonal Grid ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <svg className="absolute inset-0 w-full h-full" style={{ animation: "grid-pulse 8s ease-in-out infinite" }}>
          <defs>
            <pattern id="hex-grid" width="56" height="100" patternUnits="userSpaceOnUse" patternTransform="scale(1.2)">
              <path
                d="M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100"
                fill="none"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="0.5"
              />
              <path
                d="M28 0L56 16L56 50L28 66L0 50L0 16Z"
                fill="none"
                stroke="rgba(255,255,255,0.02)"
                strokeWidth="0.5"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hex-grid)" />
        </svg>
      </div>

      {/* ── Scanline Effect ── */}
      <div
        className="fixed inset-0 pointer-events-none z-[1]"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.008) 2px, rgba(255,255,255,0.008) 4px)",
        }}
      />

      {/* ── Ambient Glow Orbs ── */}
      <div className="fixed top-0 left-1/4 w-96 h-96 rounded-full blur-[120px] opacity-[0.04] bg-blue-500 pointer-events-none z-0" />
      <div className="fixed bottom-0 right-1/4 w-96 h-96 rounded-full blur-[120px] opacity-[0.04] bg-purple-500 pointer-events-none z-0" />

      {/* ── Main Content ── */}
      <div className="relative z-10 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <header className="mb-8" style={{ animation: "fade-up 0.6s ease-out" }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400/60">
                Sistem Aktif
              </span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white/90 tracking-tight">
            Agent Komuta Merkezi
          </h1>
          <p className="text-sm text-white/30 mt-1">
            u2Algo geliştirme takımı — gerçek zamanlı izleme ve koordinasyon
          </p>
        </header>

        {/* Stats Bar */}
        <div style={{ animation: "fade-up 0.6s ease-out 0.1s both" }}>
          <StatsBar agents={agents} tasks={tasks} />
        </div>

        {/* Agent Grid */}
        <section className="mt-8" style={{ animation: "fade-up 0.6s ease-out 0.2s both" }}>
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30 mb-4">
            Agent Takımı
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {agents.map((agent, i) => (
              <div key={agent.id} style={{ animation: `fade-up 0.5s ease-out ${0.3 + i * 0.08}s both` }}>
                <AgentCard
                  agent={agent}
                  isSelected={selectedAgent === agent.id}
                  onClick={() => handleCardClick(agent.id)}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Activity Feed + Task Board — side by side */}
        <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-4" style={{ animation: "fade-up 0.6s ease-out 0.5s both" }}>
          {/* Activity Feed */}
          <div
            className="rounded-2xl border border-white/[0.06] overflow-hidden h-[420px]"
            style={{ background: "rgba(15,23,42,0.3)", backdropFilter: "blur(16px)" }}
          >
            <ActivityFeed entries={activity} agents={agents} />
          </div>

          {/* Task Board */}
          <div
            className="rounded-2xl border border-white/[0.06] overflow-hidden h-[420px]"
            style={{ background: "rgba(15,23,42,0.3)", backdropFilter: "blur(16px)" }}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/[0.06]">
              <span className="text-xs font-semibold uppercase tracking-widest text-white/40">Görev Panosu</span>
              <span className="text-[10px] text-white/20 font-mono">({tasks.length})</span>
            </div>
            <TaskBoard tasks={tasks} agents={agents} filter={taskFilter} onFilterChange={setTaskFilter} />
          </div>
        </section>
      </div>

      {/* ── Chat Panel Overlay ── */}
      {chatOpen && activeAgent && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            onClick={() => setChatOpen(false)}
          />
          <ChatPanel
            agent={activeAgent}
            onClose={() => setChatOpen(false)}
            onSend={handleSendMessage}
          />
        </>
      )}
    </div>
  );
}
