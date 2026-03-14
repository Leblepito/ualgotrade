"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAccessToken, postAuthed } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { Navbar } from "@/components/Navbar";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

/* ------------------------------------------------------------------ */
/*  Plan badge                                                          */
/* ------------------------------------------------------------------ */

function PlanBadge({ plan }: { plan: string }) {
  const key = (plan || "free").toLowerCase();
  const variant = key === "premium" ? "warning" as const : key === "pro" ? "info" as const : "neutral" as const;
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
      <div className="min-h-screen bg-[#0a0a0f] bot-grid-bg text-white flex items-center justify-center">
        <p className="text-[#ff3366]">Failed to load account info.</p>
      </div>
    );
  }

  if (meLoading || !me) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] bot-grid-bg text-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400">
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
    <div className="min-h-screen bg-[#0a0a0f] bot-grid-bg text-white">
      <Navbar />

      <div className="max-w-2xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-10">
          <Link
            href="/indicators"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-6 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {t("nav_indicators")}
          </Link>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-[#00f0ff] to-blue-500 flex items-center justify-center text-2xl font-bold text-white shadow-lg">
              {(displayLabel[0] || "?").toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display text-white">{t("settings_title")}</h1>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm text-slate-400">{me.email}</span>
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

        {/* ---- Profile section ---- */}
        <section className="mb-6">
          <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold font-display text-slate-200 uppercase tracking-wider">{t("settings_profile")}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <div className="flex gap-3 items-end">
                  <div className="flex-1">
                    <Input
                      label={t("settings_display_name")}
                      size="sm"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={me.email || "Your name"}
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={saveDisplayName}
                    disabled={saving || !displayName.trim()}
                    loading={saving}
                  >
                    {t("settings_save")}
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1.5">{t("settings_email")}</label>
                <p className="px-4 py-2.5 rounded-lg bg-[#0d1117] border border-white/[0.06] text-slate-400 text-sm">
                  {me.email}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---- Language section ---- */}
        <section className="mb-6">
          <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold font-display text-slate-200 uppercase tracking-wider">{t("settings_language")}</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-400 mb-4">{t("settings_language_desc")}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {LOCALES.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => handleLocaleChange(loc as Locale)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg border font-medium transition-all text-sm ${
                      locale === loc
                        ? "border-[#00f0ff]/60 bg-[#00f0ff]/10 text-[#00f0ff]"
                        : "border-white/[0.06] bg-[#0d1117] text-slate-400 hover:border-white/20 hover:bg-white/[0.02]"
                    }`}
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

        {/* ---- Subscription section ---- */}
        <section className="mb-6">
          <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold font-display text-slate-200 uppercase tracking-wider">{t("settings_subscription")}</h2>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-400 font-medium">{t("settings_current_plan")}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{t("settings_plan_desc")}</p>
                </div>
                <PlanBadge plan={me.planCode} />
              </div>
              {me.planCode === "free" && (
                <Link href="/pricing" className="mt-4 inline-block">
                  <Button variant="primary" size="md" iconRight={
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  }>
                    {t("settings_upgrade")}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ---- Danger zone ---- */}
        <section>
          <div className="bg-[#0d1117] border border-[#ff3366]/10 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ff3366]/10">
              <h2 className="text-sm font-semibold text-[#ff3366] uppercase tracking-wider">{t("settings_danger_zone")}</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-400 mb-4">{t("settings_delete_desc")}</p>
              <Button
                variant="danger"
                size="md"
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
    </div>
  );
}
