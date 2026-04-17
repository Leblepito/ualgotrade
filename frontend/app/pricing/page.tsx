"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { useUser } from "@/hooks/useUser";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PLANS, type PlanCode, formatPrice } from "@/lib/plan-config";
import { MeshGradient } from "@/components/shared/MeshGradient";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { Check, X, ArrowRight, Sparkles, Shield, Clock, Lock } from "lucide-react";

type BillingCadence = "weekly" | "monthly" | "yearly";
type PaymentMethod = "card" | "asia" | "crypto" | "paytr" | "iyzico";

interface PlanCard {
  code: PlanCode;
  name: string;
  price: string;
  period: string;
  subtitle: string;
  bullets: string[];
  highlight: boolean;
  badge: string | null;
  savingsLabel: string | null;
  available: boolean;
}

function buildPlanCards(cadence: BillingCadence): PlanCard[] {
  return (Object.keys(PLANS) as PlanCode[]).map((code) => {
    const plan = PLANS[code];
    const rawPrice = plan.pricing[cadence];
    const available = rawPrice !== null;

    let displayPrice: string;
    let displayPeriod: string;
    if (!available) {
      displayPrice = formatPrice(code, "monthly");
      displayPeriod = "/mo";
    } else if (rawPrice === 0) {
      displayPrice = "Free";
      displayPeriod = "";
    } else if (cadence === "yearly") {
      const monthly = Math.round(rawPrice / 12);
      displayPrice = `$${monthly}`;
      displayPeriod = "/mo (billed yearly)";
    } else {
      displayPrice = `$${rawPrice}`;
      displayPeriod = cadence === "weekly" ? "/wk" : "/mo";
    }

    const savingsLabel =
      cadence !== "weekly" && plan.savings
        ? (plan.savings as Record<string, string>)[cadence] ?? null
        : null;

    return {
      code,
      name: plan.name,
      price: displayPrice,
      period: displayPeriod,
      subtitle: plan.subtitle,
      bullets: [...plan.features],
      highlight: plan.badge === "Most Popular",
      badge: plan.badge,
      savingsLabel,
      available,
    };
  });
}

function PricingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoggedIn, planCode: currentPlan, mutate: refreshUser } = useUser();
  const [loading, setLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openPaymentMenu, setOpenPaymentMenu] = useState<string | null>(null);
  const [cadence, setCadence] = useState<BillingCadence>("monthly");
  const plans = buildPlanCards(cadence);

  useEffect(() => {
    if (
      searchParams.get("session_id") ||
      searchParams.get("crypto_success") ||
      searchParams.get("paytr_success") ||
      searchParams.get("iyzico_success")
    ) {
      setToast("Payment successful! Your plan has been upgraded.");
      refreshUser();
    }
  }, [searchParams, refreshUser]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!openPaymentMenu) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-payment-menu]")) {
        setOpenPaymentMenu(null);
      }
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [openPaymentMenu]);

  const apiCall = async (url: string, body: object) => {
    const apiBase = apiBaseUrl();
    const res = await fetch(`${apiBase}${url}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error || `Request failed: ${res.status}`);
    }
    return res.json();
  };

  const handleUpgrade = async (
    planCode: string,
    method: PaymentMethod = "card",
  ) => {
    if (!isLoggedIn) {
      router.push("/auth");
      return;
    }

    const loadingKey = `${planCode}-${method}`;
    setLoading(loadingKey);
    setOpenPaymentMenu(null);

    try {
      let data: { url?: string; invoiceUrl?: string };
      const body = { planCode, cadence };

      switch (method) {
        case "card":
          data = await apiCall("/api/stripe/checkout", body);
          if (data.url) window.location.href = data.url;
          break;
        case "asia":
          data = await apiCall("/api/stripe/checkout-onetime", body);
          if (data.url) window.location.href = data.url;
          break;
        case "crypto":
          data = await apiCall("/api/crypto/checkout", body);
          if (data.invoiceUrl) window.location.href = data.invoiceUrl;
          break;
        case "paytr":
          data = await apiCall("/api/paytr/checkout", body);
          if (data.url) window.location.href = data.url;
          break;
        case "iyzico":
          data = await apiCall("/api/iyzico/checkout", body);
          if (data.url) window.location.href = data.url;
          break;
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  };

  const handleManageSubscription = async () => {
    setLoading("manage");
    try {
      const apiBase = apiBaseUrl();
      const res = await fetch(`${apiBase}/api/stripe/portal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to open billing portal");
      }
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  };

  const isCurrentPlan = (code: string) => code === currentPlan;
  const isPaidPlan = (code: string) => code !== "free";

  const cadences: { key: BillingCadence; label: string }[] = [
    { key: "weekly", label: "Weekly" },
    { key: "monthly", label: "Monthly" },
    { key: "yearly", label: "Yearly" },
  ];

  return (
    <div
      className="flex flex-col min-h-screen"
      style={{ background: "var(--u2-hero-gradient-start, #050510)" }}
    >
      <Navbar />

      <main className="flex-grow">
        <section className="relative overflow-hidden">
          <MeshGradient className="opacity-50" />

          <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:py-20 sm:px-6 lg:px-8">
            {/* ═══════ HERO ═══════ */}
            <ScrollReveal>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-8">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-5 uppercase tracking-[0.2em]">
                    <Sparkles className="w-3 h-3 text-[#00f0ff]/50" />
                    Pricing
                  </div>
                  <h1 className="text-4xl sm:text-5xl font-bold font-display tracking-tight text-white mb-4">
                    Upgrade your{" "}
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-blue-400">
                      edge
                    </span>
                  </h1>
                  <p className="text-sm sm:text-base max-w-xl text-white/35 leading-relaxed">
                    From paper trading to institutional-grade bots. Pick a plan
                    that fits your trading style.
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!isLoggedIn && (
                    <Link
                      href="/auth"
                      className="rounded-xl px-5 py-2.5 text-sm font-semibold border border-white/[0.08] bg-white/[0.02] text-white/60 hover:text-white hover:border-white/[0.15] hover:bg-white/[0.04] transition-all"
                    >
                      Sign in
                    </Link>
                  )}
                  {isLoggedIn && currentPlan !== "free" && (
                    <button
                      type="button"
                      onClick={handleManageSubscription}
                      disabled={loading === "manage"}
                      className="rounded-xl px-5 py-2.5 text-sm font-semibold border border-white/[0.08] bg-white/[0.02] text-white/60 hover:text-white hover:border-white/[0.15] hover:bg-white/[0.04] transition-all disabled:opacity-50"
                    >
                      {loading === "manage"
                        ? "Opening..."
                        : "Manage subscription"}
                    </button>
                  )}
                  <Link
                    href="/indicators"
                    className="group rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white font-bold px-5 py-2.5 text-sm hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 transition-all shadow-lg shadow-[#00f0ff]/10 flex items-center gap-2"
                  >
                    Open app
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>

            {/* Payment methods info banner */}
            <ScrollReveal delay={100}>
              <div className="mt-8 rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs border border-white/[0.06] bg-white/[0.02] text-white/30">
                <span className="font-bold text-white/40">Accepted:</span>
                <span className="flex items-center gap-1.5">
                  <svg
                    className="w-4 h-4 text-blue-400/60"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <rect
                      x="1"
                      y="4"
                      width="22"
                      height="16"
                      rx="2"
                      strokeWidth={1.5}
                    />
                    <path d="M1 10h22" strokeWidth={1.5} />
                  </svg>
                  Card / Bank
                </span>
                <span className="flex items-center gap-1.5">
                  <svg
                    className="w-4 h-4 text-[#00ff88]/60"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"
                      strokeWidth={1.5}
                    />
                    <path
                      d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z"
                      strokeWidth={1.5}
                    />
                  </svg>
                  Alipay / WeChat / GrabPay
                </span>
                <span className="flex items-center gap-1.5">
                  <svg
                    className="w-4 h-4 text-[#ffaa00]/60"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                      strokeWidth={1.5}
                    />
                  </svg>
                  USDT Crypto
                </span>
                <span className="flex items-center gap-1.5">
                  <svg
                    className="w-4 h-4 text-[#ff3366]/60"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      strokeWidth={1.5}
                    />
                  </svg>
                  PayTR / iyzico
                </span>
              </div>
            </ScrollReveal>

            {/* ═══════ BILLING TOGGLE ═══════ */}
            <ScrollReveal delay={80}>
              <div className="flex items-center justify-center gap-1 mt-10 mb-8 p-1 rounded-xl border border-white/[0.06] bg-white/[0.02] w-fit mx-auto">
                {cadences.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setCadence(c.key)}
                    className={`px-5 py-2 text-sm font-semibold rounded-lg transition-all duration-200 ${
                      cadence === c.key
                        ? "bg-[#00f0ff]/[0.12] text-[#00f0ff] border border-[#00f0ff]/20"
                        : "text-slate-500 hover:text-slate-300 border border-transparent"
                    }`}
                  >
                    {c.label}
                    {c.key === "yearly" && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#00ff88]">
                        SAVE 30%
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </ScrollReveal>

            {/* ═══════ PRICING CARDS ═══════ */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4 items-start">
              {plans.map((p, planIndex) => (
                <ScrollReveal key={p.code} delay={planIndex * 80}>
                  <div
                    className={`relative flex flex-col rounded-2xl border transition-all duration-300 ${
                      p.highlight
                        ? "border-[#00f0ff]/20 bg-gradient-to-b from-[#00f0ff]/[0.06] via-[#00f0ff]/[0.02] to-transparent shadow-2xl shadow-[#00f0ff]/[0.06] scale-[1.02] md:-mt-4 md:mb-4 mt-4"
                        : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] overflow-hidden"
                    } ${isCurrentPlan(p.code) ? "ring-1 ring-[#00f0ff]/30" : ""}`}
                  >
                    {/* Badge */}
                    {p.badge && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-[10px] font-bold text-black uppercase tracking-wider whitespace-nowrap shadow-lg shadow-[#00f0ff]/20">
                        {p.badge}
                      </div>
                    )}

                    {/* Badges row */}
                    <div className="flex flex-wrap gap-2 px-6 pt-6 pb-0">
                      {isCurrentPlan(p.code) && (
                        <Badge
                          variant="outline"
                          className="border-[#00ff88]/25 text-[#00ff88] bg-[#00ff88]/[0.06] text-[10px] font-bold uppercase tracking-wide"
                        >
                          YOUR PLAN
                        </Badge>
                      )}
                      {p.savingsLabel && (
                        <Badge
                          variant="outline"
                          className="border-[#00ff88]/20 text-[#00ff88] bg-[#00ff88]/[0.04] text-[10px] font-bold"
                        >
                          {p.savingsLabel}
                        </Badge>
                      )}
                    </div>

                    {/* Header */}
                    <div className="px-6 pt-4 pb-0">
                      <div className="flex items-baseline justify-between gap-3 mb-2">
                        <h3 className="text-xl font-bold font-display text-white">
                          {p.name}
                        </h3>
                        <div className="text-right">
                          <span className="font-mono-nums text-2xl font-bold text-white">
                            {p.price}
                          </span>
                          {p.period && (
                            <span className="text-xs text-white/25 ml-0.5">
                              {p.period}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-white/30 mb-5">
                        {p.subtitle}
                      </p>
                    </div>

                    {/* Features */}
                    <div className="px-6 flex-1">
                      <ul className="space-y-3 text-sm">
                        {p.bullets.map((b) => (
                          <li
                            key={b}
                            className="flex items-start gap-2.5 text-white/40"
                          >
                            <span className="w-5 h-5 rounded-md bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center shrink-0 mt-0.5">
                              <Check
                                className="w-3 h-3 text-emerald-400"
                                strokeWidth={2.5}
                              />
                            </span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* CTA */}
                    <div className="px-6 pb-6 pt-6 space-y-2">
                      {!isPaidPlan(p.code) &&
                        (isCurrentPlan(p.code) ? (
                          <Button
                            variant="outline"
                            disabled
                            className="w-full rounded-xl"
                          >
                            Current plan
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            className="w-full rounded-xl"
                            render={<Link href="/api/auth/signup" />}
                          >
                            Get Started
                          </Button>
                        ))}

                      {isPaidPlan(p.code) && isCurrentPlan(p.code) && (
                        <Button
                          variant="outline"
                          disabled
                          className="w-full rounded-xl"
                        >
                          Current plan
                        </Button>
                      )}

                      {isPaidPlan(p.code) &&
                        !isCurrentPlan(p.code) &&
                        !p.available && (
                          <Button
                            variant="outline"
                            disabled
                            className="w-full rounded-xl text-white/30"
                          >
                            Not available weekly
                          </Button>
                        )}

                      {isPaidPlan(p.code) &&
                        !isCurrentPlan(p.code) &&
                        p.available && (
                          <div className="relative w-full" data-payment-menu>
                            <Button
                              disabled={
                                loading?.startsWith(p.code) ?? false
                              }
                              onClick={() => handleUpgrade(p.code, "card")}
                              className={`w-full rounded-xl font-bold shadow-lg transition-all ${
                                p.highlight
                                  ? "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white shadow-[#00f0ff]/10"
                                  : "bg-[#00f0ff] text-black hover:bg-[#00f0ff]/80"
                              } ${loading?.startsWith(p.code) ? "opacity-50 cursor-wait" : ""}`}
                            >
                              {loading?.startsWith(p.code)
                                ? "Redirecting..."
                                : "Subscribe with Card / Bank"}
                            </Button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenPaymentMenu(
                                  openPaymentMenu === p.code
                                    ? null
                                    : p.code,
                                );
                              }}
                              className="mt-2 w-full text-center text-[11px] transition-colors py-1 text-white/25 hover:text-white/50"
                            >
                              {openPaymentMenu === p.code
                                ? "Hide options"
                                : "More payment options"}
                            </button>

                            {openPaymentMenu === p.code && (
                              <div className="mt-1 space-y-1.5 animate-fade-in">
                                <button
                                  type="button"
                                  disabled={
                                    loading?.startsWith(p.code) ?? false
                                  }
                                  onClick={() =>
                                    handleUpgrade(p.code, "asia")
                                  }
                                  className="w-full rounded-xl px-3 py-2.5 text-xs font-medium border border-white/[0.06] bg-white/[0.02] text-white/40 hover:bg-white/[0.04] hover:text-white/60 transition-all flex items-center gap-2"
                                >
                                  <svg
                                    className="w-3.5 h-3.5 text-[#00ff88]/60 flex-shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"
                                      strokeWidth={1.5}
                                    />
                                    <path
                                      d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z"
                                      strokeWidth={1.5}
                                    />
                                  </svg>
                                  Alipay / WeChat / GrabPay / FPX
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    loading?.startsWith(p.code) ?? false
                                  }
                                  onClick={() =>
                                    handleUpgrade(p.code, "crypto")
                                  }
                                  className="w-full rounded-xl px-3 py-2.5 text-xs font-medium border border-[#ffaa00]/15 bg-[#ffaa00]/[0.03] text-amber-300/70 hover:bg-[#ffaa00]/[0.06] transition-all flex items-center gap-2"
                                >
                                  <svg
                                    className="w-3.5 h-3.5 text-[#ffaa00]/60 flex-shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                                      strokeWidth={1.5}
                                    />
                                  </svg>
                                  Pay with USDT (Crypto)
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    loading?.startsWith(p.code) ?? false
                                  }
                                  onClick={() =>
                                    handleUpgrade(p.code, "paytr")
                                  }
                                  className="w-full rounded-xl px-3 py-2.5 text-xs font-medium border border-[#ff3366]/15 bg-[#ff3366]/[0.03] text-red-300/70 hover:bg-[#ff3366]/[0.06] transition-all flex items-center gap-2"
                                >
                                  <svg
                                    className="w-3.5 h-3.5 text-[#ff3366]/60 flex-shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                      strokeWidth={1.5}
                                    />
                                  </svg>
                                  PayTR (TR Cards)
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    loading?.startsWith(p.code) ?? false
                                  }
                                  onClick={() =>
                                    handleUpgrade(p.code, "iyzico")
                                  }
                                  className="w-full rounded-xl px-3 py-2.5 text-xs font-medium border border-purple-500/15 bg-purple-500/[0.03] text-purple-300/70 hover:bg-purple-500/[0.06] transition-all flex items-center gap-2"
                                >
                                  <svg
                                    className="w-3.5 h-3.5 text-purple-400/60 flex-shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                                      strokeWidth={1.5}
                                    />
                                  </svg>
                                  iyzico (TR Cards)
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>

            {/* ═══════ FEATURE COMPARISON ═══════ */}
            <ScrollReveal delay={200}>
              <div className="mt-16">
                <h2 className="text-2xl font-bold font-display text-white mb-6 tracking-tight">
                  Feature Comparison
                </h2>
                <div className="rounded-2xl overflow-x-auto border border-white/[0.06] bg-white/[0.02]">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className="text-left px-6 py-4 font-semibold text-white/35 text-xs uppercase tracking-wider">
                          Feature
                        </th>
                        <th className="px-4 py-4 font-semibold text-center text-white/50 text-xs uppercase tracking-wider">
                          Free
                        </th>
                        <th className="px-4 py-4 font-semibold text-center text-xs uppercase tracking-wider">
                          <span className="text-white/70">Starter</span>
                        </th>
                        <th className="px-4 py-4 font-semibold text-center text-xs uppercase tracking-wider">
                          <span className="text-[#00f0ff]">Pro</span>
                        </th>
                        <th className="px-4 py-4 font-semibold text-center text-xs uppercase tracking-wider">
                          <span className="text-[#ffaa00]">Premium</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        {
                          feature: "Paper Trading Bot",
                          free: "1",
                          starter: "1",
                          pro: "5",
                          premium: "10",
                        },
                        {
                          feature: "Live Trading Bots",
                          free: false,
                          starter: "1",
                          pro: "5",
                          premium: "10",
                        },
                        {
                          feature: "Backtests / month",
                          free: "10",
                          starter: "100",
                          pro: "Unlimited",
                          premium: "Unlimited",
                        },
                        {
                          feature: "Alerts",
                          free: "5",
                          starter: "25",
                          pro: "Unlimited",
                          premium: "Unlimited",
                        },
                        {
                          feature: "AI Strategy Prompts / month",
                          free: "3",
                          starter: "20",
                          pro: "Unlimited",
                          premium: "Unlimited",
                        },
                        {
                          feature: "Signal Delay",
                          free: "1 hour",
                          starter: "15 min",
                          pro: "5 min",
                          premium: "Real-time",
                        },
                        {
                          feature: "Elliott Wave + SMC",
                          free: false,
                          starter: true,
                          pro: true,
                          premium: true,
                        },
                        {
                          feature: "AI Strategy Builder",
                          free: false,
                          starter: true,
                          pro: true,
                          premium: true,
                        },
                        {
                          feature: "Marketplace Buy & Sell",
                          free: false,
                          starter: false,
                          pro: true,
                          premium: true,
                        },
                        {
                          feature: "Copy Trading",
                          free: false,
                          starter: false,
                          pro: false,
                          premium: true,
                        },
                        {
                          feature: "Agent Consensus Viewer",
                          free: false,
                          starter: false,
                          pro: false,
                          premium: true,
                        },
                        {
                          feature: "API Access",
                          free: false,
                          starter: false,
                          pro: false,
                          premium: true,
                        },
                        {
                          feature: "Weekly Billing",
                          free: false,
                          starter: true,
                          pro: false,
                          premium: false,
                        },
                        {
                          feature: "Support",
                          free: "Community",
                          starter: "Email",
                          pro: "Priority",
                          premium: "Dedicated",
                        },
                      ].map((row, i) => (
                        <tr
                          key={row.feature}
                          className={
                            i > 0 ? "border-t border-white/[0.04]" : ""
                          }
                        >
                          <td className="px-6 py-3.5 font-medium text-white/40">
                            {row.feature}
                          </td>
                          {(
                            [
                              row.free,
                              row.starter,
                              row.pro,
                              row.premium,
                            ] as (boolean | string)[]
                          ).map((val, j) => (
                            <td key={j} className="px-4 py-3.5 text-center">
                              {typeof val === "boolean" ? (
                                val ? (
                                  <div className="w-5 h-5 rounded-md bg-[#00ff88]/10 border border-[#00ff88]/15 flex items-center justify-center mx-auto">
                                    <Check
                                      className="w-3 h-3 text-[#00ff88]"
                                      strokeWidth={2.5}
                                    />
                                  </div>
                                ) : (
                                  <div className="w-5 h-5 rounded-md bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mx-auto">
                                    <X
                                      className="w-3 h-3 text-white/15"
                                      strokeWidth={2}
                                    />
                                  </div>
                                )
                              ) : (
                                <span
                                  className={`font-mono-nums ${j === 0 ? "text-white/30" : j === 1 ? "text-white/50" : j === 2 ? "text-white/70" : "text-[#ffaa00]"}`}
                                >
                                  {val}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </ScrollReveal>

            {/* ═══════ TRUST BADGES ═══════ */}
            <ScrollReveal delay={250}>
              <div className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-8">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Shield
                    className="w-4 h-4 text-[#00ff88]"
                    strokeWidth={1.5}
                  />
                  7-day money-back guarantee
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Lock
                    className="w-4 h-4 text-[#00f0ff]"
                    strokeWidth={1.5}
                  />
                  Secure payment via Stripe
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Clock
                    className="w-4 h-4 text-[#ffaa00]"
                    strokeWidth={1.5}
                  />
                  Cancel anytime
                </span>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      <Footer />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] animate-fade-in">
          <div className="rounded-xl shadow-2xl shadow-black/60 px-5 py-3.5 flex items-center gap-3 border border-white/[0.08] bg-[#0a0a1a]/95 backdrop-blur-xl">
            <svg
              className="w-5 h-5 text-[#00f0ff] flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm text-white/80">{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex flex-col min-h-screen items-center justify-center"
          style={{ background: "var(--u2-hero-gradient-start, #050510)" }}
        >
          <div className="w-6 h-6 border-2 border-[#00f0ff]/30 border-t-[#00f0ff] rounded-full animate-spin" />
          <div className="text-sm text-white/25 mt-3">Loading pricing...</div>
        </div>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
