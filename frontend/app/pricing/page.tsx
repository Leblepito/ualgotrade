"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiBaseUrl } from "@/lib/publicEnv";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { getAccessToken } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Separator } from "@/components/ui/separator";
import { PLANS } from "@/lib/plan-config";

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
    name: PLANS.free.name,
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
    name: PLANS.pro.name,
    price: `$${PLANS.pro.price}`,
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
    name: PLANS.premium.name,
    price: `$${PLANS.premium.price}`,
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
  const { user, isLoggedIn, planCode, mutate: refreshUser } = useUser();
  const currentPlan = planCode;
  const [loading, setLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openPaymentMenu, setOpenPaymentMenu] = useState<string | null>(null);

  // Show success toast if returning from Stripe or crypto
  useEffect(() => {
    if (searchParams.get("session_id") || searchParams.get("crypto_success") || searchParams.get("paytr_success") || searchParams.get("iyzico_success")) {
      setToast("Payment successful! Your plan has been upgraded.");
      refreshUser();
    }
  }, [searchParams, refreshUser]);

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
    const apiBase = apiBaseUrl();
    const res = await fetch(`${apiBase}${url}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      credentials: "include",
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
      const apiBase = apiBaseUrl();
      const res = await fetch(`${apiBase}/api/stripe/portal`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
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
    <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />

      <main className="flex-grow">
        <div className="relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#00f0ff]/10 via-transparent to-transparent pointer-events-none" />

          <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" }}>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff]" />
                  Pricing
                </div>
                <h1 className="mt-4 text-3xl sm:text-4xl font-bold font-display tracking-tight" style={{ color: "var(--u2-text-primary)" }}>
                  Upgrade your edge
                </h1>
                <p className="mt-3 text-sm sm:text-base max-w-xl" style={{ color: "var(--u2-text-muted)" }}>
                  Unlock Pro indicators, unblur the BTC aggregated funding rate, and access backtests.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!isLoggedIn && (
                  <Link
                    href="/auth"
                    className="rounded-lg px-4 py-2 text-sm font-semibold transition-colors hover:opacity-80"
                    style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-primary)" }}
                  >
                    Sign in
                  </Link>
                )}
                {isLoggedIn && currentPlan !== "free" && (
                  <button
                    type="button"
                    onClick={handleManageSubscription}
                    disabled={loading === "manage"}
                    className="rounded-lg px-4 py-2 text-sm font-semibold transition-colors hover:opacity-80 disabled:opacity-50"
                    style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-primary)" }}
                  >
                    {loading === "manage" ? "Opening..." : "Manage subscription"}
                  </button>
                )}
                <Link
                  href="/indicators"
                  className="rounded-lg bg-[#00f0ff] text-black font-bold px-4 py-2 text-sm font-semibold hover:bg-[#00f0ff]/80 transition-colors"
                >
                  Open app
                </Link>
              </div>
            </div>

            {/* Payment methods info banner */}
            <div className="mt-8 rounded-lg px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" }}>
              <span className="font-medium" style={{ color: "var(--u2-text-muted)" }}>Accepted payments:</span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><rect x="1" y="4" width="22" height="16" rx="2" strokeWidth={1.5}/><path d="M1 10h22" strokeWidth={1.5}/></svg>
                Card / Bank
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeWidth={1.5}/><path d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z" strokeWidth={1.5}/></svg>
                Alipay / WeChat / GrabPay
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-[#ffaa00]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" strokeWidth={1.5}/></svg>
                USDT Crypto
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeWidth={1.5}/></svg>
                PayTR / iyzico
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {plans.map((p) => (
                <Card
                  key={p.code}
                  className={`relative flex flex-col overflow-hidden ${p.highlight
                      ? "border-[#00f0ff]/30 bg-[#00f0ff]/5"
                      : ""
                    } ${isCurrentPlan(p.code) ? "ring-1 ring-[#00f0ff]/50" : ""}`}
                  style={!p.highlight ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" } : undefined}
                >
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap gap-2">
                      {p.highlight && (
                        <Badge variant="outline" className="border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10 text-[10px]">
                          MOST POPULAR
                        </Badge>
                      )}
                      {isCurrentPlan(p.code) && (
                        <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">
                          YOUR PLAN
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <CardTitle className="text-xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>{p.name}</CardTitle>
                      <div className="text-sm font-semibold" style={{ color: "var(--u2-text-muted)" }}>
                        <span className="font-mono-nums">{p.price}</span>
                        {p.period && <span>{p.period}</span>}
                      </div>
                    </div>
                    <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>{p.subtitle}</p>
                  </CardHeader>

                  <CardContent className="flex-1">
                    <ul className="space-y-2.5 text-sm" style={{ color: "var(--u2-text-muted)" }}>
                      {p.bullets.map((b) => (
                        <li key={b} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: "var(--u2-text-muted)" }} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>

                  <CardFooter className="flex-col gap-2 bg-transparent border-t-0 pt-0 pb-5 px-4">
                    {/* Free plan — Get Started or Current plan */}
                    {!isPaidPlan(p.code) && (
                      isCurrentPlan(p.code) ? (
                        <Button variant="outline" disabled className="w-full">
                          Current plan
                        </Button>
                      ) : (
                        <Button variant="outline" className="w-full" render={<Link href="/api/auth/signup" />}>
                          Get Started
                        </Button>
                      )
                    )}

                    {/* Paid plan — payment methods */}
                    {isPaidPlan(p.code) && isCurrentPlan(p.code) && (
                      <Button variant="outline" disabled className="w-full">
                        Current plan
                      </Button>
                    )}

                    {isPaidPlan(p.code) && !isCurrentPlan(p.code) && (
                      <div className="relative w-full" data-payment-menu>
                        {/* Main upgrade button — Card/Bank */}
                        <Button
                          disabled={loading?.startsWith(p.code) ?? false}
                          onClick={() => handleUpgrade(p.code, "card")}
                          className={`w-full bg-[#00f0ff] text-black font-bold hover:bg-[#00f0ff]/80 ${loading?.startsWith(p.code) ? "opacity-50 cursor-wait" : ""}`}
                        >
                          {loading?.startsWith(p.code) ? "Redirecting..." : "Subscribe with Card / Bank"}
                        </Button>

                        {/* More payment options toggle */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPaymentMenu(openPaymentMenu === p.code ? null : p.code);
                          }}
                          className="mt-1.5 w-full text-center text-[11px] transition-colors py-1"
                          style={{ color: "var(--u2-text-muted)" }}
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
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium transition-colors flex items-center gap-2 hover:opacity-80"
                              style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" }}
                            >
                              <svg className="w-3.5 h-3.5 text-[#00ff88] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeWidth={1.5}/><path d="M2 12h20M12 2c2.5 3 4 6.5 4 10s-1.5 7-4 10c-2.5-3-4-6.5-4-10s1.5-7 4-10z" strokeWidth={1.5}/></svg>
                              Alipay / WeChat / GrabPay / FPX
                              <span className="ml-auto text-[10px]" style={{ color: "var(--u2-text-muted)" }}>30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "crypto")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-[#ffaa00]/20 bg-[#ffaa00]/5 text-amber-200 hover:bg-[#ffaa00]/10 hover:text-amber-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-[#ffaa00] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" strokeWidth={1.5}/></svg>
                              Pay with USDT (Crypto)
                              <span className="ml-auto text-[10px]" style={{ color: "var(--u2-text-muted)" }}>30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "paytr")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-[#ff3366]/20 bg-[#ff3366]/5 text-red-200 hover:bg-[#ff3366]/10 hover:text-red-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-[#ff3366] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeWidth={1.5}/></svg>
                              PayTR (TR Cards)
                              <span className="ml-auto text-[10px]" style={{ color: "var(--u2-text-muted)" }}>30 days</span>
                            </button>
                            <button
                              type="button"
                              disabled={loading?.startsWith(p.code) ?? false}
                              onClick={() => handleUpgrade(p.code, "iyzico")}
                              className="w-full rounded-lg px-3 py-2 text-xs font-medium border border-purple-500/20 bg-purple-500/5 text-purple-200 hover:bg-purple-500/10 hover:text-purple-100 transition-colors flex items-center gap-2"
                            >
                              <svg className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" strokeWidth={1.5}/></svg>
                              iyzico (TR Cards)
                              <span className="ml-auto text-[10px]" style={{ color: "var(--u2-text-muted)" }}>30 days</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>

            {/* Feature comparison matrix */}
            <div className="mt-10">
              <h2 className="text-xl font-bold font-display mb-4" style={{ color: "var(--u2-text-primary)" }}>Feature Comparison</h2>
              <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                      <th className="text-left px-5 py-3 font-semibold" style={{ color: "var(--u2-text-muted)" }}>Feature</th>
                      <th className="px-5 py-3 font-semibold text-center" style={{ color: "var(--u2-text-primary)" }}>Free</th>
                      <th className="px-5 py-3 font-semibold text-center text-[#00f0ff]">Pro</th>
                      <th className="px-5 py-3 font-semibold text-center" style={{ color: "#ffaa00" }}>Premium</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { feature: "Bot count", free: "1", pro: "3", premium: "Unlimited" },
                      { feature: "Backtests / day", free: "—", pro: "50", premium: "Unlimited" },
                      { feature: "Alerts", free: "3", pro: "20", premium: "Unlimited" },
                      { feature: "Indicators", free: "S/R", pro: "+SMC", premium: "+EW + all" },
                      { feature: "Marketplace sell", free: false, pro: true, premium: true },
                      { feature: "Priority support", free: false, pro: false, premium: true },
                    ].map((row, i) => (
                      <tr key={row.feature} style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}>
                        <td className="px-5 py-3 font-medium" style={{ color: "var(--u2-text-muted)" }}>{row.feature}</td>
                        {[row.free, row.pro, row.premium].map((val, j) => (
                          <td key={j} className="px-5 py-3 text-center">
                            {typeof val === "boolean" ? (
                              val
                                ? <span className="text-[#00ff88] font-bold">&#10003;</span>
                                : <span style={{ color: "var(--u2-text-muted)" }}>&#10007;</span>
                            ) : (
                              <span style={{ color: j === 0 ? "var(--u2-text-muted)" : j === 1 ? "var(--u2-text-primary)" : "#ffaa00" }}>{val}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] animate-fade-in">
          <div className="rounded-lg shadow-2xl shadow-black/60 px-5 py-3 flex items-center gap-3" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
            <svg className="w-5 h-5 text-[#00f0ff] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm" style={{ color: "var(--u2-text-primary)" }}>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col min-h-screen items-center justify-center" style={{ background: "var(--u2-surface-base)" }}>
        <div className="text-sm" style={{ color: "var(--u2-text-muted)" }}>Loading pricing...</div>
      </div>
    }>
      <PricingContent />
    </Suspense>
  );
}
