"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAccessToken, patchJson } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";
import { apiBaseUrl } from "@/lib/publicEnv";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { Navbar } from "@/components/layout/Navbar";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ReferralSection } from "@/components/ReferralSection";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import TwoFactorSetup from "@/components/TwoFactorSetup";
import { Info } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Plan badge                                                          */
/* ------------------------------------------------------------------ */

function PlanBadge({ plan }: { plan: string }) {
  const key = (plan || "free").toLowerCase();
  const variant = key === "premium" ? "default" as const : key === "pro" ? "secondary" as const : "outline" as const;
  const labels: Record<string, string> = { free: "Free", pro: "Pro", premium: "Premium" };
  return <Badge variant={variant}>{labels[key] || key}</Badge>;
}

const API_BASE = apiBaseUrl();

interface NotifPrefs {
  emailSignals: boolean;
  emailWeekly: boolean;
  telegramSignals: boolean;
  telegramChatId: string | null;
  pushBrowser: boolean;
}

/* ------------------------------------------------------------------ */
/*  Settings Page                                                       */
/* ------------------------------------------------------------------ */

export default function SettingsPage() {
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();

  const { user: me, isLoading: meLoading, isError: meError, error: meErrorObj } = useUser();

  const [displayName, setDisplayName] = useState("");
  const [displayNameInit, setDisplayNameInit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Notification prefs
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    emailSignals: true,
    emailWeekly: true,
    telegramSignals: false,
    telegramChatId: null,
    pushBrowser: false,
  });
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Sessions
  const [sessions, setSessions] = useState<Array<{ id: string; userAgent: string | null; ip: string | null; lastUsedAt: string | null; createdAt: string }>>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSession, setRevokingSession] = useState<string | null>(null);

  // Redirect if not logged in
  useEffect(() => {
    if (!getAccessToken()) {
      router.push("/auth");
    }
  }, [router]);

  // Initialize displayName once user loads
  useEffect(() => {
    if (me && !displayNameInit) {
       
      setDisplayName(me.displayName || "");
       
      setDisplayNameInit(true);
    }
  }, [me, displayNameInit]);

  // Redirect on 401
  useEffect(() => {
    if (meErrorObj && meErrorObj.status === 401) {
      router.push("/auth");
    }
  }, [meErrorObj, router]);

  /* Save display name */
  const saveDisplayName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      await patchJson("/api/account/display-name", { displayName: displayName.trim() });
      setSaveMsg(t("settings_saved"));
      setTimeout(() => setSaveMsg(null), 3000);
    } catch {
      setSaveMsg(t("settings_save_error"));
    } finally {
      setSaving(false);
    }
  };

  const fetchNotifPrefs = useCallback(async () => {
    if (!me) return;
    setNotifLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/account/notification-prefs`, { credentials: "include" });
      if (res.ok) setNotifPrefs(await res.json());
    } catch { /* ignore */ } finally {
      setNotifLoading(false);
    }
  }, [me]);

  useEffect(() => { fetchNotifPrefs(); }, [fetchNotifPrefs]);

  const saveNotifPrefs = async () => {
    setNotifSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/account/notification-prefs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(notifPrefs),
      });
      if (!res.ok) throw new Error();
      setSaveMsg(t("settings_saved"));
      setTimeout(() => setSaveMsg(null), 3000);
    } catch {
      setSaveMsg(t("settings_save_error"));
    } finally {
      setNotifSaving(false);
    }
  };

  const fetchSessions = useCallback(async () => {
    if (!me) return;
    setSessionsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/account/sessions`, { credentials: "include" });
      if (res.ok) setSessions(await res.json());
    } catch { /* ignore */ } finally {
      setSessionsLoading(false);
    }
  }, [me]);

  const handleChangePassword = async () => {
    if (!newPassword || !currentPassword) return;
    if (newPassword !== confirmPassword) { setPwMsg({ text: "Passwords do not match.", ok: false }); return; }
    if (newPassword.length < 8) { setPwMsg({ text: "Password must be at least 8 characters.", ok: false }); return; }
    setPwSaving(true);
    setPwMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/account/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change password");
      setPwMsg({ text: data.message || "Password changed successfully.", ok: true });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (err) {
      setPwMsg({ text: err instanceof Error ? err.message : "Failed to change password", ok: false });
    } finally {
      setPwSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingSession(sessionId);
    try {
      await fetch(`${API_BASE}/api/account/sessions/${sessionId}`, { method: "DELETE", credentials: "include" });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch { /* ignore */ } finally {
      setRevokingSession(null);
    }
  };

  /* Change language */
  const handleLocaleChange = (loc: Locale) => {
    setLocale(loc);
    setSaveMsg(t("settings_lang_changed", { lang: LOCALE_NAMES[loc] }));
    setTimeout(() => setSaveMsg(null), 3000);
  };

  if (meError && meErrorObj?.status !== 401) {
    return (
      <div className="min-h-screen bot-grid-bg flex items-center justify-center" style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}>
        <p className="text-[#ff3366]">Failed to load account info.</p>
      </div>
    );
  }

  if (meLoading || !me) {
    return (
      <div className="min-h-screen bot-grid-bg flex items-center justify-center" style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}>
        <div className="flex items-center gap-3" style={{ color: "var(--u2-text-muted)" }}>
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          {t("common_loading")}
        </div>
      </div>
    );
  }

  const displayLabel = me.displayName || me.email || "User";

  return (
    <div className="min-h-screen bot-grid-bg" style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}>
      <Navbar />

      <div className="max-w-2xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/indicators"
            className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors hover:opacity-80"
            style={{ color: "var(--u2-text-muted)" }}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {t("nav_indicators")}
          </Link>

          <div className="flex items-center gap-5">
            {/* Avatar with upload hint */}
            <div className="relative group">
              <div className="w-18 h-18 w-[72px] h-[72px] rounded-2xl bg-gradient-to-br from-[#00f0ff]/80 to-blue-500 flex items-center justify-center text-2xl font-bold shadow-lg border-2 border-[#00f0ff]/20" style={{ color: "#fff" }}>
                {(displayLabel[0] || "?").toUpperCase()}
              </div>
              <div className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer" title="Change avatar (coming soon)">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                </svg>
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>{t("settings_title")}</h1>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-sm" style={{ color: "var(--u2-text-muted)" }}>{me.email}</span>
                <PlanBadge plan={me.planCode} />
                {me.isEmailVerified && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-[#00ff88]">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                    </svg>
                    Verified
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Floating toast */}
        {saveMsg && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border px-5 py-3 text-sm shadow-2xl border-[#00ff88]/20 bg-[#00ff88]/10 text-[#00ff88]">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            {saveMsg}
          </div>
        )}

        {/* ---- Tabs ---- */}
        <Tabs defaultValue="profil">
          <TabsList variant="line" className="mb-6 w-full">
            <TabsTrigger value="profil">{t("settings_tab_profile")}</TabsTrigger>
            <TabsTrigger value="guvenlik">{t("settings_tab_security")}</TabsTrigger>
            <TabsTrigger value="bildirimler">{t("settings_tab_notifications")}</TabsTrigger>
            <TabsTrigger value="api">{t("settings_tab_api_keys")}</TabsTrigger>
          </TabsList>

          {/* ── Profil ── */}
          <TabsContent value="profil">
            <div className="space-y-6">
              {/* Profile section */}
              <section>
                <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                  <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                    <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>{t("settings_profile")}</h2>
                  </div>
                  <div className="p-6 space-y-5">
                    <div>
                      <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>
                        Display Name
                      </label>
                      <div className="flex gap-3">
                        <Input
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder={me.email || "Your display name"}
                          className="flex-1"
                        />
                        <Button
                          variant="default"
                          size="default"
                          onClick={saveDisplayName}
                          disabled={saving || !displayName.trim()}
                        >
                          {saving ? (
                            <span className="flex items-center gap-1.5">
                              <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              Saving…
                            </span>
                          ) : t("settings_save")}
                        </Button>
                      </div>
                      <p className="text-xs mt-1.5" style={{ color: "var(--u2-text-muted)" }}>
                        Shown across the platform and in the navigation bar.
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>{t("settings_email")}</label>
                      <div className="flex items-center gap-2">
                        <p className="flex-1 px-4 py-2.5 rounded-lg text-sm" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-muted)" }}>
                          {me.email}
                        </p>
                        {me.isEmailVerified && (
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-[#00ff88] whitespace-nowrap">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            Verified
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Language section */}
              <section>
                <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                  <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                    <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>{t("settings_language")}</h2>
                  </div>
                  <div className="p-6">
                    <p className="text-sm mb-4" style={{ color: "var(--u2-text-muted)" }}>{t("settings_language_desc")}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {LOCALES.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => handleLocaleChange(loc as Locale)}
                          className={`flex items-center gap-3 px-4 py-3 rounded-lg border font-medium transition-all text-sm ${
                            locale === loc
                              ? "border-[#00f0ff]/60 bg-[#00f0ff]/10 text-[#00f0ff]"
                              : "hover:opacity-80"
                          }`}
                          style={locale !== loc ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-overlay)", color: "var(--u2-text-muted)" } : undefined}
                        >
                          <span className="text-xl">{LOCALE_FLAGS[loc as Locale]}</span>
                          <span>{LOCALE_NAMES[loc as Locale]}</span>
                          {locale === loc && (
                            <svg className="w-4 h-4 ml-auto text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* Subscription section */}
              <section>
                <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                  <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                    <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>{t("settings_subscription")}</h2>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>{t("settings_current_plan")}</p>
                        <p className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{t("settings_plan_desc")}</p>
                      </div>
                      <PlanBadge plan={me.planCode} />
                    </div>

                    {/* Subscription expiry warning */}
                    {me.subscriptionEnd && (() => {
                      const end = new Date(me.subscriptionEnd!);
                      const daysLeft = Math.ceil((end.getTime() - Date.now()) / 86400000);
                      if (daysLeft <= 0) return (
                        <div className="rounded-lg px-4 py-3 text-xs" style={{ background: "rgba(255,51,102,0.08)", border: "1px solid rgba(255,51,102,0.15)", color: "#ff3366" }}>
                          {t("sub_expired")} <a href="/pricing" className="underline font-semibold">{t("sub_renew")}</a>
                        </div>
                      );
                      if (daysLeft <= 3) return (
                        <div className="rounded-lg px-4 py-3 text-xs" style={{ background: "rgba(255,51,102,0.06)", border: "1px solid rgba(255,51,102,0.12)", color: "#ff3366" }}>
                          {t("sub_expiring_soon").replace("{days}", String(daysLeft))}
                        </div>
                      );
                      if (daysLeft <= 7) return (
                        <div className="rounded-lg px-4 py-3 text-xs" style={{ background: "rgba(255,170,0,0.06)", border: "1px solid rgba(255,170,0,0.12)", color: "#ffaa00" }}>
                          {t("sub_expiring").replace("{days}", String(daysLeft))}
                        </div>
                      );
                      return null;
                    })()}

                    {/* Usage stats */}
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: "Bots", used: 1, total: me.planCode === "free" ? 1 : me.planCode === "pro" ? 3 : "∞" },
                        { label: "Backtests/day", used: 0, total: me.planCode === "free" ? 5 : me.planCode === "pro" ? 50 : "∞" },
                        { label: "Alerts", used: 0, total: me.planCode === "free" ? 3 : me.planCode === "pro" ? 20 : "∞" },
                      ].map((stat) => (
                        <div key={stat.label} className="rounded-lg p-3 text-center" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}>
                          <div className="text-base font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>
                            {stat.used}<span className="text-xs font-normal" style={{ color: "var(--u2-text-muted)" }}>/{stat.total}</span>
                          </div>
                          <div className="text-[10px] mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{stat.label}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      {me.planCode === "free" ? (
                        <Link href="/pricing">
                          <Button variant="default" size="default">
                            {t("settings_upgrade")}
                          </Button>
                        </Link>
                      ) : (
                        <>
                          <Link href="/pricing">
                            <Button variant="outline" size="default">
                              Plan Değiştir
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="default"
                            onClick={async () => {
                              try {
                                const base = apiBaseUrl();
                                const res = await fetch(`${base}/api/stripe/portal`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  credentials: "include",
                                });
                                if (res.ok) {
                                  const data = await res.json();
                                  if (data.url) window.location.href = data.url;
                                }
                              } catch { /* silent */ }
                            }}
                          >
                            {t("settings_manage_billing")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Referral — Invite Friends */}
              <ReferralSection />

              {/* Danger zone */}
              <section>
                <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid rgba(255, 51, 102, 0.1)" }}>
                  <div className="px-6 py-4" style={{ borderBottom: "1px solid rgba(255, 51, 102, 0.1)" }}>
                    <h2 className="text-sm font-semibold text-[#ff3366] uppercase tracking-wider">{t("settings_danger_zone")}</h2>
                  </div>
                  <div className="p-6">
                    <p className="text-sm mb-4" style={{ color: "var(--u2-text-muted)" }}>{t("settings_delete_desc")}</p>
                    <Button
                      variant="destructive"
                      size="default"
                      onClick={() => {
                        if (confirm(t("settings_delete_confirm"))) {
                          alert(t("settings_delete_contact"));
                        }
                      }}
                    >
                      {t("settings_delete_account")}
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </TabsContent>

          {/* ── Güvenlik ── */}
          <TabsContent value="guvenlik">
            <div className="space-y-6">
              {/* 2FA */}
              <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                  <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>{t("settings_2fa_title")}</h2>
                </div>
                <div className="p-6">
                  <TwoFactorSetup />
                </div>
              </div>

              {/* Password change */}
              <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                  <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>Change Password</h2>
                </div>
                <div className="p-6 space-y-4">
                  {pwMsg && (
                    <div
                      className={`flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm ${pwMsg.ok ? "text-[#00ff88]" : "text-[#ff3366]"}`}
                      style={{ border: `1px solid ${pwMsg.ok ? "rgba(0,255,136,0.2)" : "rgba(255,51,102,0.2)"}`, background: pwMsg.ok ? "rgba(0,255,136,0.05)" : "rgba(255,51,102,0.05)" }}
                    >
                      <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        {pwMsg.ok
                          ? <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          : <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                        }
                      </svg>
                      {pwMsg.text}
                    </div>
                  )}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>Current Password</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-[#00f0ff]/30 transition-shadow"
                        style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-primary)" }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>New Password</label>
                      <input
                        type="password"
                        placeholder="Min 8 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-[#00f0ff]/30 transition-shadow"
                        style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-primary)" }}
                      />
                      {/* Password strength bar */}
                      {newPassword.length > 0 && (
                        <div className="mt-2">
                          <div className="flex gap-1 mb-1">
                            {[1, 2, 3, 4].map((level) => {
                              const strength = [
                                newPassword.length >= 8,
                                /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword),
                                /\d/.test(newPassword),
                                /[^A-Za-z0-9]/.test(newPassword),
                              ].filter(Boolean).length;
                              const colors = ["#ff3366", "#ffaa00", "#00f0ff", "#00ff88"];
                              return (
                                <div
                                  key={level}
                                  className="h-1 flex-1 rounded-full transition-colors duration-300"
                                  style={{ background: level <= strength ? colors[strength - 1] : "var(--u2-surface-overlay)" }}
                                />
                              );
                            })}
                          </div>
                          <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
                            {(() => {
                              const s = [newPassword.length >= 8, /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword), /\d/.test(newPassword), /[^A-Za-z0-9]/.test(newPassword)].filter(Boolean).length;
                              return ["", "Weak", "Fair", "Good", "Strong"][s];
                            })()}
                          </p>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>Confirm New Password</label>
                      <input
                        type="password"
                        placeholder="Re-enter new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleChangePassword()}
                        className="w-full rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-[#00f0ff]/30 transition-shadow"
                        style={{
                          background: "var(--u2-surface-overlay)",
                          border: `1px solid ${confirmPassword && confirmPassword !== newPassword ? "rgba(255,51,102,0.4)" : "var(--u2-border-subtle)"}`,
                          color: "var(--u2-text-primary)",
                        }}
                      />
                      {confirmPassword && confirmPassword !== newPassword && (
                        <p className="text-xs mt-1 text-[#ff3366]">Passwords do not match</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="default"
                    size="default"
                    onClick={handleChangePassword}
                    disabled={pwSaving || !currentPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                  >
                    {pwSaving ? (
                      <span className="flex items-center gap-1.5">
                        <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Changing…
                      </span>
                    ) : "Change Password"}
                  </Button>
                </div>
              </div>

              {/* Active sessions */}
              <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
                <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                  <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>Active Sessions</h2>
                  <button
                    onClick={fetchSessions}
                    className="text-xs transition-colors hover:opacity-80"
                    style={{ color: "var(--u2-text-muted)" }}
                  >
                    {sessionsLoading ? "Loading..." : "Refresh"}
                  </button>
                </div>
                <div className="p-6">
                  {sessions.length === 0 && !sessionsLoading ? (
                    <button
                      onClick={fetchSessions}
                      className="text-sm transition-colors hover:opacity-80"
                      style={{ color: "var(--u2-text-muted)" }}
                    >
                      Click to load sessions
                    </button>
                  ) : (
                    <div className="space-y-2">
                      {sessions.map((s) => (
                        <div key={s.id} className="flex items-center justify-between rounded-lg px-4 py-3 text-xs"
                          style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}>
                          <div>
                            <div className="font-medium truncate max-w-xs" style={{ color: "var(--u2-text-primary)" }}>
                              {s.userAgent ? s.userAgent.slice(0, 60) + (s.userAgent.length > 60 ? "…" : "") : "Unknown device"}
                            </div>
                            <div className="mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
                              {s.ip || "—"} · last active {s.lastUsedAt ? new Date(s.lastUsedAt).toLocaleString() : "unknown"}
                            </div>
                          </div>
                          <button
                            onClick={() => handleRevokeSession(s.id)}
                            disabled={revokingSession === s.id}
                            className="ml-4 text-[10px] px-2 py-1 rounded border border-[#ff3366]/30 text-[#ff3366] hover:bg-[#ff3366]/10 transition-colors disabled:opacity-50"
                          >
                            {revokingSession === s.id ? "…" : "Revoke"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ── Bildirimler ── */}
          <TabsContent value="bildirimler">
            <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
              <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>{t("settings_tab_notifications")}</h2>
              </div>
              <div className="p-6 space-y-5">
                {notifLoading ? (
                  <div className="flex items-center gap-2 text-sm" style={{ color: "var(--u2-text-muted)" }}>
                    <div className="w-4 h-4 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
                    Loading...
                  </div>
                ) : (
                  <>
                    {/* Email toggles */}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--u2-text-muted)" }}>Email</p>
                      <div className="space-y-3">
                        {[
                          { key: "emailSignals" as const, label: "Trading signal alerts", desc: "Receive an email when new signals fire" },
                          { key: "emailWeekly" as const, label: "Weekly performance digest", desc: "Summary of your bots and portfolio every Monday" },
                        ].map((item) => (
                          <label key={item.key} className="flex items-center justify-between cursor-pointer rounded-lg px-4 py-3" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}>
                            <div>
                              <div className="text-sm font-medium" style={{ color: "var(--u2-text-primary)" }}>{item.label}</div>
                              <div className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{item.desc}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setNotifPrefs((p) => ({ ...p, [item.key]: !p[item.key] }))}
                              className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${notifPrefs[item.key] ? "bg-[#00f0ff]" : "bg-[var(--u2-surface-base)]"}`}
                              style={!notifPrefs[item.key] ? { border: "2px solid var(--u2-border-subtle)" } : undefined}
                            >
                              <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${notifPrefs[item.key] ? "translate-x-4" : "translate-x-0"}`} />
                            </button>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Telegram */}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--u2-text-muted)" }}>Telegram</p>
                      <label className="flex items-center justify-between cursor-pointer rounded-lg px-4 py-3 mb-3" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}>
                        <div>
                          <div className="text-sm font-medium" style={{ color: "var(--u2-text-primary)" }}>Telegram signal alerts</div>
                          <div className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>Send signals to your Telegram chat</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setNotifPrefs((p) => ({ ...p, telegramSignals: !p.telegramSignals }))}
                          className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${notifPrefs.telegramSignals ? "bg-[#00f0ff]" : "bg-[var(--u2-surface-base)]"}`}
                          style={!notifPrefs.telegramSignals ? { border: "2px solid var(--u2-border-subtle)" } : undefined}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${notifPrefs.telegramSignals ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </label>
                      {notifPrefs.telegramSignals && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Your Telegram Chat ID (e.g. 123456789)"
                            value={notifPrefs.telegramChatId || ""}
                            onChange={(e) => setNotifPrefs((p) => ({ ...p, telegramChatId: e.target.value || null }))}
                            className="flex-1 rounded-lg px-3 py-2 text-sm outline-none"
                            style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-primary)" }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      <Button variant="default" size="default" onClick={saveNotifPrefs} disabled={notifSaving}>
                        {notifSaving ? "Saving..." : t("settings_save")}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </TabsContent>

          {/* ── API Anahtarları ── */}
          <TabsContent value="api">
            <div className="space-y-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>{t("common_coming_soon")}</AlertTitle>
                <AlertDescription>
                  {t("settings_api_coming_soon")}
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
