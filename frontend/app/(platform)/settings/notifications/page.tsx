"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/hooks/useUser";
import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Navbar } from "@/components/layout/Navbar";

const API_BASE = apiBaseUrl();

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface NotificationPrefs {
  telegramChatId: string | null;
  discordWebhookUrl: string | null;
  emailNotifications: boolean;
  notifyTradeExecuted: boolean;
  notifyPredictionResolved: boolean;
  notifyBotStatus: boolean;
  notifyDailySummary: boolean;
  notifyStrategyGenerated: boolean;
  notifyEmergencyStop: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  telegramChatId: null,
  discordWebhookUrl: null,
  emailNotifications: true,
  notifyTradeExecuted: true,
  notifyPredictionResolved: true,
  notifyBotStatus: true,
  notifyDailySummary: true,
  notifyStrategyGenerated: false,
  notifyEmergencyStop: true,
};

// ---------------------------------------------------------------------------
// Toggle component
// ---------------------------------------------------------------------------

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer group">
      <span className="flex flex-col gap-0.5">
        <span className="text-white text-sm font-medium group-hover:text-[#00f0ff] transition-colors">
          {label}
        </span>
        {description && (
          <span className="text-slate-400 text-xs">{description}</span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#00f0ff] focus:ring-offset-2 focus:ring-offset-slate-950 ${
          checked
            ? "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] border-transparent"
            : "bg-white/10 border-white/20"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg transform transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

// ---------------------------------------------------------------------------
// Section card wrapper
// ---------------------------------------------------------------------------

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white/[0.03] border border-white/[0.06] rounded-xl p-5 space-y-4 ${className}`}
    >
      {children}
    </div>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-white font-display font-semibold text-base">
      {children}
    </h2>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function NotificationsSettingsPage() {
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();

  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [discordInput, setDiscordInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!userLoading && !user) {
      router.push("/auth/signin");
    }
  }, [user, userLoading, router]);

  // Fetch saved preferences
  const fetchPrefs = useCallback(async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/account/notification-prefs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPrefs({
          telegramChatId: data.telegramChatId ?? null,
          discordWebhookUrl: data.discordWebhookUrl ?? null,
          emailNotifications: data.emailNotifications ?? true,
          notifyTradeExecuted: data.notifyTradeExecuted ?? true,
          notifyPredictionResolved: data.notifyPredictionResolved ?? true,
          notifyBotStatus: data.notifyBotStatus ?? true,
          notifyDailySummary: data.notifyDailySummary ?? true,
          notifyStrategyGenerated: data.notifyStrategyGenerated ?? false,
          notifyEmergencyStop: data.notifyEmergencyStop ?? true,
        });
        setDiscordInput(data.discordWebhookUrl ?? "");
      }
    } catch {
      // Silently fall back to defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchPrefs();
    }
  }, [user, fetchPrefs]);

  const handleSave = async () => {
    const token = getAccessToken();
    if (!token) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const body = {
        ...prefs,
        discordWebhookUrl: discordInput.trim() || null,
      };
      const res = await fetch(`${API_BASE}/api/account/notification-prefs`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setSaveMsg({ type: "ok", text: "Preferences saved." });
        setPrefs((p) => ({ ...p, discordWebhookUrl: body.discordWebhookUrl }));
      } else {
        setSaveMsg({ type: "err", text: "Failed to save. Please try again." });
      }
    } catch {
      setSaveMsg({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const handleTestDiscord = async () => {
    const webhook = discordInput.trim();
    if (!webhook) return;
    setTestingDiscord(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/api/account/notification-prefs/test-discord`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? ""}`,
        },
        body: JSON.stringify({ webhookUrl: webhook }),
      });
      if (res.ok) {
        setSaveMsg({ type: "ok", text: "Test message sent to Discord!" });
      } else {
        setSaveMsg({ type: "err", text: "Discord test failed. Check the webhook URL." });
      }
    } catch {
      setSaveMsg({ type: "err", text: "Could not reach Discord. Check the URL." });
    } finally {
      setTestingDiscord(false);
    }
  };

  const set = <K extends keyof NotificationPrefs>(key: K, value: NotificationPrefs[K]) =>
    setPrefs((p) => ({ ...p, [key]: value }));

  if (userLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isTelegramConnected = !!prefs.telegramChatId;

  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        {/* Page header */}
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            className="text-slate-400 hover:text-white transition-colors text-sm"
          >
            Settings
          </Link>
          <span className="text-white/20">/</span>
          <span className="text-white text-sm">Notifications</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-3xl">🔔</span>
          <div>
            <h1 className="text-white font-display font-bold text-2xl">
              Notification Settings
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Choose how and when u2Algo reaches you.
            </p>
          </div>
        </div>

        {/* Feedback banner */}
        {saveMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm border ${
              saveMsg.type === "ok"
                ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]"
                : "bg-[#ff3366]/10 border-[#ff3366]/30 text-[#ff3366]"
            }`}
          >
            {saveMsg.text}
          </div>
        )}

        {/* Telegram */}
        <Card>
          <CardTitle>Telegram Bot</CardTitle>
          {isTelegramConnected ? (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00ff88]" />
              <span className="text-[#00ff88] text-sm font-medium">
                Connected (chat ID: {prefs.telegramChatId})
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="text-slate-400 text-sm">Not connected</span>
              </div>
              <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg p-4 space-y-1">
                <p className="text-white text-sm font-medium">How to connect:</p>
                <ol className="text-slate-400 text-sm list-decimal list-inside space-y-1">
                  <li>
                    Open Telegram and search for{" "}
                    <span className="text-[#00f0ff] font-mono">@u2algo_bot</span>
                  </li>
                  <li>
                    Send the command:{" "}
                    <span className="text-[#00f0ff] font-mono">/start</span>
                  </li>
                  <li>The bot will link your account automatically.</li>
                </ol>
              </div>
            </div>
          )}
        </Card>

        {/* Discord */}
        <Card>
          <CardTitle>Discord Webhook</CardTitle>
          <p className="text-slate-400 text-xs">
            Paste an Incoming Webhook URL from your Discord server settings.
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              value={discordInput}
              onChange={(e) => setDiscordInput(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="flex-1 bg-white/[0.05] border border-white/[0.10] rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f0ff]/50 transition"
            />
            <button
              type="button"
              onClick={handleTestDiscord}
              disabled={!discordInput.trim() || testingDiscord}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white/[0.06] border border-white/[0.10] text-white hover:bg-white/[0.10] disabled:opacity-40 disabled:cursor-not-allowed transition whitespace-nowrap"
            >
              {testingDiscord ? "Sending..." : "Test Send"}
            </button>
          </div>
        </Card>

        {/* Email */}
        <Card>
          <CardTitle>Email Notifications</CardTitle>
          <Toggle
            checked={prefs.emailNotifications}
            onChange={(v) => set("emailNotifications", v)}
            label="Send email notifications"
            description={`Emails will be sent to ${user?.email ?? "your account email"}.`}
          />
        </Card>

        {/* Event toggles */}
        <Card>
          <CardTitle>Which notifications do you want?</CardTitle>
          <div className="divide-y divide-white/[0.06] space-y-0">
            {[
              {
                key: "notifyTradeExecuted" as const,
                label: "Trade executed / closed",
                description: "When a bot opens or closes a position",
              },
              {
                key: "notifyPredictionResolved" as const,
                label: "Prediction resolved",
                description: "When your Arena predictions are settled",
              },
              {
                key: "notifyBotStatus" as const,
                label: "Bot status changed",
                description: "Bot started, stopped, or kill switch triggered",
              },
              {
                key: "notifyDailySummary" as const,
                label: "Daily summary (23:00 UTC)",
                description: "P&L, Arena wins, u2coin balance, XP",
              },
              {
                key: "notifyStrategyGenerated" as const,
                label: "Strategy generated",
                description: "When AI finishes generating a new strategy",
              },
              {
                key: "notifyEmergencyStop" as const,
                label: "Emergency stop alerts",
                description: "Critical — always recommended",
              },
            ].map(({ key, label, description }) => (
              <div key={key} className="py-3 first:pt-0 last:pb-0">
                <Toggle
                  checked={prefs[key] as boolean}
                  onChange={(v) => set(key, v)}
                  label={label}
                  description={description}
                />
              </div>
            ))}
          </div>
        </Card>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-slate-950 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </main>
    </div>
  );
}
