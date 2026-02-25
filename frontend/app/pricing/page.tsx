"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getAccessToken, getMe } from "@/lib/auth";

type Plan = {
  code: "free" | "pro" | "premium";
  name: string;
  price: string;
  period: string;
  subtitle: string;
  bullets: string[];
  highlight?: boolean;
};

const plans: Plan[] = [
  {
    code: "free",
    name: "Free",
    price: "$0",
    period: "",
    subtitle: "Get started with the basics",
    bullets: [
      "Support / Resistance indicator",
      "BTC aggregated funding rate (blurred)",
      "Backtest: not available",
    ],
  },
  {
    code: "pro",
    name: "Pro",
    price: "$39.99",
    period: "/mo",
    subtitle: "For serious retail traders",
    bullets: [
      "Order Block / Breaker Block + Elliott Wave",
      "Unblur aggregated funding rate",
      "Backtests per day: 20",
    ],
    highlight: true,
  },
  {
    code: "premium",
    name: "Premium",
    price: "$59.99",
    period: "/mo",
    subtitle: "Higher limits for power users",
    bullets: [
      "Order Block / Breaker Block + Elliott Wave",
      "Unblur aggregated funding rate",
      "Backtests per day: 50",
    ],
  },
];

type PaymentMethod = "card" | "asia" | "crypto" | "paytr" | "iyzico";

function PricingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<string>("free");
  const [loading, setLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openPaymentMenu, setOpenPaymentMenu] = useState<string | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    setIsLoggedIn(!!token);
    if (token) {
      getMe()
        .then((me) => setCurrentPlan(me.planCode))
        .catch(() => {});
    }
  }, []);

  // Show success toast if returning from Stripe or crypto
  useEffect(() => {
    if (searchParams.get("session_id") || searchParams.get("crypto_success") || searchParams.get("paytr_success") || searchParams.get("iyzico_success")) {
      setToast("Payment successful! Your plan has been upgraded.");
      getMe()
        .then((me) => setCurrentPlan(me.planCode))
        .catch(() => {});
    }
  }, [searchParams]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  // Close payment menu on outside click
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
    const token = getAccessToken();
    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
    const res = await fetch(`${apiBase}${url}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error || `Request failed: ${res.status}`);
    }
    return res.json();
  };

  const handleUpgrade = async (planCode: string, method: PaymentMethod = "card") => {
    if (!isLoggedIn) {
      router.push("/auth");
      return;
    }

    const loadingKey = `${planCode}-${method}`;
    setLoading(loadingKey);
    setOpenPaymentMenu(null);

    try {
      let data: { url?: string; invoiceUrl?: string };

      switch (method) {
        case "card":
          data = await apiCall("/api/stripe/checkout", { planCode });
          if (data.url) window.location.href = data.url;
          break;
        case "asia":
          data = await apiCall("/api/stripe/checkout-onetime", { planCode });
          if (data.url) window.location.href = data.url;
          break;
        case "crypto":
          data = await apiCall("/api/crypto/checkout", { planCode });
          if (data.invoiceUrl) window.location.href = data.invoiceUrl;
          break;
        case "paytr":
          data = await apiCall("/api/paytr/checkout", { planCode });
          if (data.url) window.location.href = data.url;
          break;
        case "iyzico":
          data = await apiCall("/api/iyzico/checkout", { planCode });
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
      const token = getAccessToken();
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
      const res = await fetch(`${apiBase}/api/stripe/portal`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to open billing portal");
      }

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  };

  const isCurrentPlan = (planCode: string) => planCode === currentPlan;
  const isPaidPlan = (planCode: string) => planCode !== "free";

  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Navbar />

      <main className="flex-grow">
        <div className="relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-500/10 via-transparent to-transparent pointer-events-none" />

          <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Pricing
                </div>
                <h1 className="mt-4 text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Upgrade your edge
                </h1>
                <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-xl">
                  Unlock Pro indicators, unblur the BTC aggregated funding rate, and access backtests.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!isLoggedIn && (
                  <Link
                    href="/auth"
                    className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    Sign in
                  </Link>
                )}
                {isLoggedIn && currentPlan !== "free" && (
                  <button
                    type="button"
                    onClick={handleManageSubscription}
                    disabled={loading === "manage"}
                    className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors disabled:opacity-50"
                  >
                    {loading === "manage" ? "Opening..." : "Manage subscription"}
                  </button>
                )}
                <Link
                  href="/indicators"
                  className="rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-colors"
                >
                  Open app
                </Link>
              </div>
            </div>

            {/* Payment methods info banner */}
            <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="font-medium text-slate-300">Accepted payments:</span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><rect x="1" y="4" width="22" height="16" rx="2" strokeWidth={1.5}/><path d="M1 10h22" strokeWidth={1.5}/></svg>
                Card / Bank
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeWidth={1.5}/><path d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z" strokeWidth={1.5}/></svg>
                Alipay / WeChat / GrabPay
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" strokeWidth={1.5}/></svg>
                USDT Crypto
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeWidth={1.5}/></svg>
                PayTR / iyzico
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {plans.map((p) => (
                <div
                  key={p.code}
                  className={`relative flex flex-col rounded-2xl border p-5 sm:p-6 overflow-hidden ${p.highlight
                      ? "border-cyan-500/30 bg-cyan-500/5"
                      : "border-white/10 bg-white/[0.03]"
                    } ${isCurrentPlan(p.code) ? "ring-1 ring-cyan-500/50" : ""}`}
                >
                  {p.highlight && (
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold text-cyan-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      MOST POPULAR
                    </div>
                  )}

                  {isCurrentPlan(p.code) && (
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      YOUR PLAN
                    </div>
                  )}

                  <div className="flex items-baseline justify-between gap-3">
                    <div className="text-xl font-bold text-white">{p.name}</div>
                    <div className="text-sm font-semibold text-slate-300">
                      {p.price}
                      {p.period && <span className="text-slate-500">{p.period}</span>}
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-slate-500">{p.subtitle}</div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
                    {p.bullets.map((b) => (
                      <li key={b} className="flex gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-500" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-6 space-y-2">
                    {/* Free plan — disabled button */}
                    {!isPaidPlan(p.code) && (
                      <button
                        type="button"
                        disabled
                        className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold border border-white/10 bg-white/5 text-slate-400 cursor-not-allowed"
                      >
                        {isCurrentPlan(p.code) ? "Current plan" : "Free tier"}
                      </button>
                    )}

                    {/* Paid plan — payment methods */}
                    {isPaidPlan(p.code) && isCurrentPlan(p.code) && (
                      <button
                        type="button"
                        disabled
                        className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold border border-white/10 bg-white/5 text-slate-400 cursor-not-allowed"
                      >
                        Current plan
                      </button>
                    )}

                    {isPaidPlan(p.code) && !isCurrentPlan(p.code) && (
                      <div className="relative" data-payment-menu>
                        {/* Main upgrade button — Card/Bank */}
                        <button
                          type="button"
                          disabled={loading?.startsWith(p.code) ?? false}
                          onClick={() => handleUpgrade(p.code, "card")}
                          className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 ${loading?.startsWith(p.code) ? "opacity-50 cursor-wait" : ""}`}
                        >
                          {loading?.startsWith(p.code) ? "Redirecting..." : "Upgrade with Card / Bank"}
                        </button>

                        {/* More payment options toggle */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPaymentMenu(openPaymentMenu === p.code ? null : p.code);
                          }}
                          className="mt-1.5 w-full text-center text-[11px] text-slate-500 hover:text-slate-300 transition-colors py-1"
                        >
                          {openPaymentMenu === p.code ? "Hide options" : "More payment options"}
                        </button>

                        {/* Dropdown: Asian + Crypto */}
                        {openPaymentMenu === p.code && (
                          <div className="mt-1 space-y-1.5 animate-fade-in">
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "asia")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-green-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeWidth={1.5}/><path d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z" strokeWidth={1.5}/></svg>
                              Alipay / WeChat / GrabPay / FPX
                              <span className="ml-auto text-[10px] text-slate-500">30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "crypto")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-amber-500/20 bg-amber-500/5 text-amber-200 hover:bg-amber-500/10 hover:text-amber-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" strokeWidth={1.5}/></svg>
                              Pay with USDT (Crypto)
                              <span className="ml-auto text-[10px] text-slate-500">30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "paytr")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-red-500/20 bg-red-500/5 text-red-200 hover:bg-red-500/10 hover:text-red-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-red-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeWidth={1.5}/></svg>
                              PayTR (TR Cards)
                              <span className="ml-auto text-[10px] text-slate-500">30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "iyzico")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-purple-500/20 bg-purple-500/5 text-purple-200 hover:bg-purple-500/10 hover:text-purple-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" strokeWidth={1.5}/></svg>
                              iyzico (TR Cards)
                              <span className="ml-auto text-[10px] text-slate-500">30 days</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] animate-fade-in">
          <div className="rounded-xl border border-white/10 bg-slate-900/95 shadow-2xl shadow-black/60 px-5 py-3 flex items-center gap-3">
            <svg className="w-5 h-5 text-cyan-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm text-slate-200">{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col min-h-screen bg-black items-center justify-center">
        <div className="text-slate-400 text-sm">Loading pricing...</div>
      </div>
    }>
      <PricingContent />
    </Suspense>
  );
}
