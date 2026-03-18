"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAccessToken, postAuthed } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { Navbar } from "@/components/layout/Navbar";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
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

  // Redirect if not logged in
  useEffect(() => {
    if (!getAccessToken()) {
      router.push("/auth");
    }
  }, [router]);

  // Initialize displayName once user loads
  useEffect(() => {
    if (me && !displayNameInit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayName(me.displayName || "");
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
      await postAuthed("/api/account/display-name", { displayName: displayName.trim() });
      setSaveMsg(t("settings_saved"));
      setTimeout(() => setSaveMsg(null), 3000);
    } catch {
      setSaveMsg(t("settings_save_error"));
    } finally {
      setSaving(false);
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

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-[#00f0ff] to-blue-500 flex items-center justify-center text-2xl font-bold shadow-lg" style={{ color: "#fff" }}>
              {(displayLabel[0] || "?").toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>{t("settings_title")}</h1>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm" style={{ color: "var(--u2-text-muted)" }}>{me.email}</span>
                <PlanBadge plan={me.planCode} />
              </div>
            </div>
          </div>
        </div>

        {/* Success / error message */}
        {saveMsg && (
          <div className="mb-6 rounded-lg border border-[#00ff88]/20 bg-[#00ff88]/10 px-4 py-3 text-sm text-[#00ff88]">
            {saveMsg}
          </div>
        )}

        {/* ---- Tabs ---- */}
        <Tabs defaultValue="profil">
          <TabsList variant="line" className="mb-6 w-full">
            <TabsTrigger value="profil">Profil</TabsTrigger>
            <TabsTrigger value="guvenlik">Güvenlik</TabsTrigger>
            <TabsTrigger value="bildirimler">Bildirimler</TabsTrigger>
            <TabsTrigger value="api">API Anahtarları</TabsTrigger>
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
                  <div className="p-6 space-y-4">
                    <div>
                      <div className="flex gap-3 items-end">
                        <div className="flex-1">
                          <Input
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder={me.email || "Your name"}
                          />
                        </div>
                        <Button
                          variant="default"
                          size="default"
                          onClick={saveDisplayName}
                          disabled={saving || !displayName.trim()}
                        >
                          {t("settings_save")}
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--u2-text-muted)" }}>{t("settings_email")}</label>
                      <p className="px-4 py-2.5 rounded-lg text-sm" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-muted)" }}>
                        {me.email}
                      </p>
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
                        <Link href="/pricing">
                          <Button variant="outline" size="default">
                            Plan Değiştir
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </section>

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
            <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
              <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>İki Faktörlü Doğrulama</h2>
              </div>
              <div className="p-6">
                <TwoFactorSetup />
              </div>
            </div>
          </TabsContent>

          {/* ── Bildirimler ── */}
          <TabsContent value="bildirimler">
            <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
              <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                <h2 className="text-sm font-semibold font-display uppercase tracking-wider" style={{ color: "var(--u2-text-primary)" }}>Bildirimler</h2>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  Sinyal bildirimleri, bot durum güncellemeleri ve fiyat alarmları yakında burada yapılandırılabilecek.
                </p>
                <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-xs" style={{ background: "var(--u2-surface-overlay)", color: "var(--u2-text-muted)", border: "1px solid var(--u2-border-subtle)" }}>
                  <span>Şu an bildirimler uygulama içi olarak çalışmaktadır. Yakında e-posta ve Telegram seçenekleri eklenecek.</span>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ── API Anahtarları ── */}
          <TabsContent value="api">
            <div className="space-y-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Yakında</AlertTitle>
                <AlertDescription>
                  API anahtar yönetimi yakında bu bölümde kullanıma açılacaktır. Exchange bağlantılarınızı güvenli şekilde yönetebileceksiniz.
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
