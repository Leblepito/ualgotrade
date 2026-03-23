"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Users, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function ReferralSection() {
  const { t } = useI18n();
  const [code, setCode] = useState<string | null>(null);
  const [stats, setStats] = useState({ referral_count: 0, total_bonus_earned: 0 });
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const base = apiBaseUrl();

  useEffect(() => {
    fetch(`${base}/api/referral/stats`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setCode(data.code);
          setStats({ referral_count: data.referral_count, total_bonus_earned: data.total_bonus_earned });
        }
      })
      .catch(() => {});
  }, [base]);

  const generateCode = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${base}/api/referral/generate`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setCode(data.code);
      }
    } catch { /* silent */ }
    setLoading(false);
  };

  const copyLink = async () => {
    if (!code) return;
    const link = `https://u2algo.com/auth?ref=${code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* silent */ }
  };

  return (
    <section>
      <div className="rounded-lg overflow-hidden" style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}>
        <div className="px-6 py-4 flex items-center gap-2" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <Users className="w-4 h-4 text-[#00f0ff]" />
          <h2 className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>{t("referral_title")}</h2>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
            {t("referral_desc")}
          </p>

          {code ? (
            <>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-3 py-2 rounded-lg font-mono text-sm" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)", color: "var(--u2-text-primary)" }}>
                  u2algo.com/auth?ref={code}
                </div>
                <Button variant="outline" size="default" onClick={copyLink}>
                  {copied ? <Check className="w-4 h-4 text-[#00ff88]" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <div className="flex gap-4 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                <span>{t("referral_invited")}: <strong className="text-white">{stats.referral_count}</strong></span>
                <span>{t("referral_earned")}: <strong className="text-[#00ff88]">{stats.total_bonus_earned}</strong> u2coin</span>
              </div>
            </>
          ) : (
            <Button variant="default" size="default" onClick={generateCode} disabled={loading}>
              {loading ? "..." : t("referral_generate")}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
