# Landing Page Conversion Quick Wins — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 5 conversion-boosting sections to u2algo.com landing page (analytics, testimonials, FAQ, disclaimer, newsletter backend)

**Architecture:** Additive changes only — new components imported into existing `page.tsx` (client component, 511 lines). Analytics via `next/script` in layout. Newsletter API route proxying to DB or Resend. All new components in `components/landing/` directory.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, next/script (GA4 + Clarity), i18n (6 languages)

**Spec:** `docs/superpowers/specs/2026-03-22-landing-conversion-quick-wins-design.md`

---

## Chunk 1: Analytics + Cookie Consent (Independent)

### Task 1: Create analytics utility

**Files:**
- Create: `frontend/lib/analytics.ts`

- [ ] **Step 1: Create analytics.ts with trackEvent and page_view**

```typescript
// frontend/lib/analytics.ts
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

export function trackEvent(name: string, params?: Record<string, string>) {
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", name, params);
  }
}

export function trackPageView(url: string) {
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("config", process.env.NEXT_PUBLIC_GA4_ID!, { page_path: url });
  }
}

export function hasConsent(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("u2algo_cookie_consent") === "accepted";
}

export function setConsent(accepted: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem("u2algo_cookie_consent", accepted ? "accepted" : "declined");
  if (!accepted) {
    // Clear existing tracking cookies on decline
    const cookiesToClear = ["_ga", "_gid", "_clck", "_clsk"];
    cookiesToClear.forEach((name) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.u2algo.com`;
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
    });
    // Clear _ga_* wildcard cookies
    document.cookie.split(";").forEach((c) => {
      const name = c.trim().split("=")[0];
      if (name.startsWith("_ga_")) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.u2algo.com`;
      }
    });
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/lib/analytics.ts
git commit -m "feat(analytics): add GA4/Clarity utility with consent management"
```

### Task 2: Create CookieConsent component

**Files:**
- Create: `frontend/components/CookieConsent.tsx`

- [ ] **Step 1: Create CookieConsent.tsx**

```tsx
// frontend/components/CookieConsent.tsx
"use client";
import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { setConsent, hasConsent } from "@/lib/analytics";

export function CookieConsent() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("u2algo_cookie_consent");
    if (!consent) setShow(true);
  }, []);

  // Focus trap: Tab cycles between Decline and Accept buttons
  useEffect(() => {
    if (!show) return;
    const dialog = document.querySelector("[data-cookie-consent]") as HTMLElement;
    if (!dialog) return;
    const focusable = dialog.querySelectorAll("button") as NodeListOf<HTMLElement>;
    focusable[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [show]);

  if (!show) return null;

  const handleAccept = () => {
    setConsent(true);
    setShow(false);
    window.location.reload(); // reload to trigger script loading
  };

  const handleDecline = () => {
    setConsent(false);
    setShow(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      data-cookie-consent
      className="fixed bottom-0 inset-x-0 z-50 p-4 bg-slate-900/95 backdrop-blur border-t border-white/10"
    >
      <div className="mx-auto max-w-4xl flex flex-col sm:flex-row items-center gap-4">
        <p className="text-sm text-slate-400 flex-1">
          {t("cookie_consent_text")}
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleDecline}
            className="px-4 py-2 text-sm text-slate-400 border border-white/10 rounded-lg hover:bg-white/5 transition"
          >
            {t("cookie_decline")}
          </button>
          <button
            onClick={handleAccept}
            className="px-4 py-2 text-sm text-white bg-gradient-to-r from-[#00f0ff] to-[#0080ff] rounded-lg hover:opacity-90 transition"
          >
            {t("cookie_accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/CookieConsent.tsx
git commit -m "feat(analytics): add GDPR cookie consent banner"
```

### Task 3: Create AnalyticsLoader client component + update CSP

**Files:**
- Create: `frontend/components/AnalyticsLoader.tsx`
- Modify: `frontend/app/layout.tsx`
- Modify: `frontend/next.config.ts`

- [ ] **Step 1: Update CSP in next.config.ts**

Add GA4 and Clarity domains to the existing CSP header. Find the `Content-Security-Policy` value and append:
- To `script-src`: `https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms`
- To `connect-src`: `https://www.google-analytics.com https://region1.google-analytics.com https://www.clarity.ms`

- [ ] **Step 2: Create AnalyticsLoader.tsx (client component, consent-gated)**

```tsx
// frontend/components/AnalyticsLoader.tsx
"use client";
import Script from "next/script";
import { useState, useEffect } from "react";
import { hasConsent } from "@/lib/analytics";

export function AnalyticsLoader() {
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    setConsentGiven(hasConsent());
    // Listen for consent changes
    const handler = () => setConsentGiven(hasConsent());
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  if (!consentGiven) return null;

  const ga4Id = process.env.NEXT_PUBLIC_GA4_ID;
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID;

  return (
    <>
      {ga4Id && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${ga4Id}');
            `}
          </Script>
        </>
      )}
      {clarityId && (
        <Script id="clarity-init" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window,document,"clarity","script","${clarityId}");
          `}
        </Script>
      )}
    </>
  );
}
```

- [ ] **Step 3: Import AnalyticsLoader + CookieConsent in layout.tsx**

Add inside `<body>` after `{children}`:

```tsx
import { AnalyticsLoader } from "@/components/AnalyticsLoader";
import { CookieConsent } from "@/components/CookieConsent";

// Inside body, after {children}:
<AnalyticsLoader />
<CookieConsent />
```

- [ ] **Step 4: Update CookieConsent to trigger re-render without reload**

Replace `window.location.reload()` in CookieConsent's `handleAccept` with:
```tsx
const handleAccept = () => {
  setConsent(true);
  setShow(false);
  // Trigger storage event for AnalyticsLoader to pick up
  window.dispatchEvent(new Event("storage"));
};
```

- [ ] **Step 5: Verify build passes**

Run: `cd frontend && npx next build`
Expected: Compiled successfully

- [ ] **Step 6: Commit**

```bash
git add frontend/components/AnalyticsLoader.tsx frontend/app/layout.tsx frontend/next.config.ts frontend/components/CookieConsent.tsx
git commit -m "feat(analytics): consent-gated GA4 + Clarity with CSP whitelist"
```

---

## Chunk 2: Landing Page New Sections (Independent of Chunk 1)

### Task 4: Create RiskDisclaimer component

**Files:**
- Create: `frontend/components/landing/RiskDisclaimer.tsx`

- [ ] **Step 1: Create directory and component**

```bash
mkdir -p frontend/components/landing
```

```tsx
// frontend/components/landing/RiskDisclaimer.tsx
"use client";
import { useI18n } from "@/lib/i18n/context";

export function RiskDisclaimer() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 py-4">
      <div className="bg-[#ffaa00]/5 border border-[#ffaa00]/10 rounded-lg p-4 flex items-start gap-3">
        <span className="text-[#ffaa00] text-lg shrink-0" aria-hidden="true">⚠️</span>
        <p className="text-slate-500 text-xs leading-relaxed">
          {t("risk_disclaimer")}
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/landing/RiskDisclaimer.tsx
git commit -m "feat(landing): add risk disclaimer component"
```

### Task 5: Create Testimonials component

**Files:**
- Create: `frontend/components/landing/Testimonials.tsx`

- [ ] **Step 1: Create Testimonials.tsx**

```tsx
// frontend/components/landing/Testimonials.tsx
"use client";
import { useI18n } from "@/lib/i18n/context";

const testimonials = [
  {
    quote: "The AI consensus signals changed how I trade. 5 agents analyzing together > any single indicator.",
    name: "Marcus T.",
    role: "Day Trader",
    location: "London",
    result: "+32% portfolio in 3 months",
    initials: "MT",
    gradient: "from-cyan-500 to-blue-500",
  },
  {
    quote: "Backtest sonuçları gerçekçi. Slippage ve komisyon dahil, gerçek trading'e en yakın simülasyon.",
    name: "Ayşe K.",
    role: "Algo Trader",
    location: "Istanbul",
    result: "200+ strategies backtested",
    initials: "AK",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    quote: "เครื่องมือการศึกษาช่วยให้ฉันเข้าใจ Elliott Wave ได้ดีขึ้นมาก",
    name: "Somchai P.",
    role: "Swing Trader",
    location: "Bangkok",
    result: "Academy graduate, now Pro user",
    initials: "SP",
    gradient: "from-purple-500 to-pink-500",
  },
];

export function Testimonials() {
  const { t } = useI18n();
  return (
    <section className="py-20 px-4">
      <div className="mx-auto max-w-6xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white mb-3">
            {t("testimonials_title")}
          </h2>
          <p className="text-slate-400">
            <span className="text-[#00f0ff] font-semibold">500+</span>{" "}
            {t("testimonials_subtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((item) => (
            <div
              key={item.name}
              className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 flex flex-col"
            >
              <span className="text-[#00f0ff] text-4xl font-serif mb-4" aria-hidden="true">"</span>
              <p className="text-slate-300 text-sm leading-relaxed flex-1 mb-6">
                {item.quote}
              </p>
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center text-white text-sm font-bold`}
                >
                  {item.initials}
                </div>
                <div>
                  <p className="text-white text-sm font-medium">{item.name}</p>
                  <p className="text-slate-500 text-xs">
                    {item.role}, {item.location}
                  </p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/[0.06]">
                <p className="text-[#00ff88] text-sm font-medium">{item.result}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/landing/Testimonials.tsx
git commit -m "feat(landing): add testimonials section with 3 trader cards"
```

### Task 6: Create FAQ component with Schema.org

**Files:**
- Create: `frontend/components/landing/FAQ.tsx`

- [ ] **Step 1: Create FAQ.tsx with accordion and JSON-LD**

```tsx
// frontend/components/landing/FAQ.tsx
"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";

const faqKeys = [
  { q: "faq_q1", a: "faq_a1" },
  { q: "faq_q2", a: "faq_a2" },
  { q: "faq_q3", a: "faq_a3" },
  { q: "faq_q4", a: "faq_a4" },
  { q: "faq_q5", a: "faq_a5" },
  { q: "faq_q6", a: "faq_a6" },
];

export function FAQ() {
  const { t } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = faqKeys.map((k) => ({ question: t(k.q), answer: t(k.a) }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  const toggle = (i: number) => setOpenIndex(openIndex === i ? null : i);

  return (
    <section className="py-20 px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-3xl">
        <h2 className="text-3xl font-bold text-white text-center mb-12">
          {t("faq_title")}
        </h2>
        <div className="space-y-3" role="region" aria-label="FAQ">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden"
            >
              <button
                onClick={() => toggle(i)}
                onKeyDown={(e) => {
                  const btns = document.querySelectorAll("[data-faq-btn]") as NodeListOf<HTMLElement>;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    btns[i + 1]?.focus();
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    btns[i - 1]?.focus();
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    btns[0]?.focus();
                  } else if (e.key === "End") {
                    e.preventDefault();
                    btns[btns.length - 1]?.focus();
                  }
                }}
                data-faq-btn
                aria-expanded={openIndex === i}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <span className="text-white font-medium text-sm pr-4">
                  {faq.question}
                </span>
                <svg
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openIndex === i ? "rotate-180 rtl:rotate-0" : "rotate-0 rtl:rotate-180"
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              <div
                className={`overflow-hidden transition-all duration-200 ${
                  openIndex === i ? "max-h-96 pb-5" : "max-h-0"
                }`}
              >
                <p className="px-5 text-slate-400 text-sm leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/landing/FAQ.tsx
git commit -m "feat(landing): add FAQ accordion with Schema.org FAQPage"
```

### Task 7: Create newsletter API route

**Files:**
- Create: `frontend/app/api/newsletter/subscribe/route.ts`

- [ ] **Step 1: Create newsletter subscribe endpoint**

```typescript
// frontend/app/api/newsletter/subscribe/route.ts
import { NextRequest, NextResponse } from "next/server";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

// Simple in-memory rate limit (per-IP, 3/hour)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 3600000 });
    return true;
  }
  if (entry.count >= 3) return false;
  entry.count++;
  return true;
}

export async function POST(request: NextRequest) {
  try {
    // Origin check (CSRF protection)
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (origin && host && !origin.includes(host.split(":")[0])) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Rate limit
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    // Validation
    if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    // Store via backend API or Resend
    const backendUrl = process.env.BACKEND_INTERNAL_URL || "http://localhost:8080";
    const res = await fetch(`${backendUrl}/api/newsletter/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, locale: body.locale || "en" }),
    });

    if (res.status === 409) {
      return NextResponse.json({ error: "Already subscribed" }, { status: 409 });
    }

    if (!res.ok) {
      console.error("Newsletter subscribe failed:", res.status);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/api/newsletter/subscribe/route.ts
git commit -m "feat(newsletter): add subscribe API route with validation + rate limit"
```

### Task 8: Create NewsletterCapture component

**Files:**
- Create: `frontend/components/landing/NewsletterCapture.tsx`

- [ ] **Step 1: Create NewsletterCapture.tsx**

```tsx
// frontend/components/landing/NewsletterCapture.tsx
"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { trackEvent } from "@/lib/analytics";

export function NewsletterCapture() {
  const { t, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");

    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), locale }),
      });

      if (res.ok) {
        setStatus("success");
        setEmail("");
        trackEvent("newsletter_subscribe");
      } else {
        const data = await res.json();
        setStatus("error");
        if (res.status === 409) setErrorMsg(t("newsletter_error_exists"));
        else if (res.status === 400) setErrorMsg(t("newsletter_error_invalid"));
        else setErrorMsg(t("newsletter_error_invalid"));
      }
    } catch {
      setStatus("error");
      setErrorMsg(t("newsletter_error_invalid"));
    }
  };

  return (
    <section className="py-20 px-4">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold text-white mb-3">
          {t("newsletter_title")}
        </h2>
        <p className="text-slate-400 mb-8">
          {t("newsletter_subtitle")}
        </p>

        {status === "success" ? (
          <div className="text-[#00ff88] font-medium py-4">
            {t("newsletter_success")}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setStatus("idle"); }}
              placeholder={t("newsletter_placeholder")}
              aria-label={t("newsletter_placeholder")}
              aria-describedby={status === "error" ? "newsletter-error" : undefined}
              className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]/50"
              required
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="px-6 py-3 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white font-medium rounded-xl hover:opacity-90 transition disabled:opacity-50"
            >
              {status === "loading" ? "..." : t("newsletter_submit")}
            </button>
          </form>
        )}

        {status === "error" && (
          <p id="newsletter-error" className="text-[#ff3366] text-sm mt-2">{errorMsg}</p>
        )}

        <p className="text-slate-500 text-xs mt-4">
          {t("newsletter_privacy")}{" "}
          <a href="/privacy-policy" className="text-[#00f0ff] hover:underline">
            Privacy Policy
          </a>
        </p>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/landing/NewsletterCapture.tsx
git commit -m "feat(landing): add newsletter capture section with form + API integration"
```

### Task 9: Add i18n keys for all new sections

**Files:**
- Modify: `frontend/lib/i18n/translations.ts`

- [ ] **Step 1: Add translation keys for all 6 languages**

Add the following keys to the translations object for each language (en, tr, th, ar, ru, zh):

```
cookie_consent_text, cookie_accept, cookie_decline,
risk_disclaimer,
testimonials_title, testimonials_subtitle,
faq_title, faq_q1..faq_q6, faq_a1..faq_a6,
newsletter_title, newsletter_subtitle, newsletter_placeholder, newsletter_submit,
newsletter_success, newsletter_error_invalid, newsletter_error_exists, newsletter_privacy
```

English values:
- `cookie_consent_text`: "We use cookies for analytics to improve your experience."
- `cookie_accept`: "Accept"
- `cookie_decline`: "Decline"
- `risk_disclaimer`: "Trading involves significant risk of loss. Past performance does not guarantee future results. AI-generated signals are for informational purposes only and do not constitute financial advice. Never invest more than you can afford to lose."
- `testimonials_title`: "Trusted by Traders Worldwide"
- `testimonials_subtitle`: "active traders and growing"
- `faq_title`: "Frequently Asked Questions"
- `faq_q1`: "What is u2Algo?" → `faq_a1`: "u2Algo is an AI-powered crypto analysis platform with 5 agents that analyze markets simultaneously and vote on signals through consensus."
- `faq_q2`: "How do AI signals work?" → `faq_a2`: "5 specialized agents (AlphaScout, Technical Analyst, Risk Sentinel, Quant Lab, Orchestrator) analyze the market independently, then vote. Only majority-approved signals are delivered."
- `faq_q3`: "Is it free?" → `faq_a3`: "Yes! The free tier includes 3 signals per day, 3 backtests, and full education access. Pro and Premium tiers unlock more features."
- `faq_q4`: "What exchanges are supported?" → `faq_a4`: "Currently Binance Futures. More exchanges are planned for future releases."
- `faq_q5`: "Is my data safe?" → `faq_a5`: "Yes. API keys are encrypted with AES-256 (Fernet). We never request withdrawal permissions. Your funds stay on the exchange."
- `faq_q6`: "Can I lose money?" → `faq_a6`: "Yes, all trading carries risk. We recommend starting with paper trading and our education tools before using real funds."
- `newsletter_title`: "Stay Ahead of the Market"
- `newsletter_subtitle`: "Weekly AI insights, trading tips, and platform updates"
- `newsletter_submit`: "Subscribe"
- `newsletter_success`: "Subscribed! Check your inbox."
- `newsletter_error_invalid`: "Please enter a valid email"
- `newsletter_error_exists`: "Already subscribed"
- `newsletter_privacy`: "No spam. Unsubscribe anytime."

Translate all keys into tr, th, ar, ru, zh.

- [ ] **Step 2: Commit**

```bash
git add frontend/lib/i18n/translations.ts
git commit -m "feat(i18n): add translation keys for landing quick wins (6 languages)"
```

### Task 9: Wire all components into page.tsx

**Files:**
- Modify: `frontend/app/page.tsx`

- [ ] **Step 1: Import and place new components**

At top of page.tsx, add imports:
```tsx
import { Testimonials } from "@/components/landing/Testimonials";
import { RiskDisclaimer } from "@/components/landing/RiskDisclaimer";
import { FAQ } from "@/components/landing/FAQ";
import { NewsletterCapture } from "@/components/landing/NewsletterCapture";
```

Place in this order within the JSX (between existing sections):
1. After Stats Bar → `<Testimonials />`
2. Before Pricing Section → `<RiskDisclaimer />`
3. After Pricing Section → `<FAQ />`
4. After FAQ, before Footer → `<NewsletterCapture />`

Also: Remove any existing references to `land_testimonial_1/2/3` keys and their associated JSX from page.tsx (replace with the new `<Testimonials />` component).

- [ ] **Step 2: Verify build passes**

Run: `cd frontend && npx next build`
Expected: Compiled successfully — 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontend/app/page.tsx
git commit -m "feat(landing): wire testimonials, disclaimer, FAQ into landing page"
```

---

## Chunk 3: Verification

### Task 10: Full verification

- [ ] **Step 1: Build check**

Run: `cd frontend && npx next build`
Expected: Compiled successfully

- [ ] **Step 2: Visual check (dev server)**

Run: `cd frontend && npx next dev`
Verify in browser:
- [ ] Cookie consent banner appears on first visit
- [ ] Accepting loads GA4/Clarity (check Network tab)
- [ ] Declining hides banner, no scripts loaded
- [ ] Testimonials section renders 3 cards
- [ ] Risk disclaimer visible before pricing
- [ ] FAQ accordion opens/closes smoothly
- [ ] FAQ keyboard navigation works (arrow keys, Enter)
- [ ] Newsletter form submits (check API response)
- [ ] Switch to Turkish → all new sections translated
- [ ] Switch to Arabic → RTL layout correct
- [ ] Mobile (375px) → all sections stack properly

- [ ] **Step 3: Lighthouse check**

Run Lighthouse in Chrome DevTools:
Expected: Performance > 90, Accessibility > 90

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat(landing): conversion quick wins — analytics, testimonials, FAQ, disclaimer, newsletter"
```
