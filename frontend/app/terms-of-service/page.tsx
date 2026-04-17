"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import Link from "next/link";

interface Section {
  id: string;
  title: string;
  content: string[];
}

const SECTIONS: Section[] = [
  {
    id: "acceptance",
    title: "1. Acceptance of Terms",
    content: [
      "By accessing or using U2Algo (the \"Service\"), you agree to be bound by these Terms of Service (\"Terms\"). If you do not agree to all of these Terms, you may not access or use the Service.",
      "We reserve the right to modify these Terms at any time. Continued use of the Service after changes constitutes acceptance of the updated Terms. We will notify registered users of material changes via email or in-app notification.",
      "You must be at least 18 years of age to use this Service. By using U2Algo, you represent and warrant that you meet this age requirement.",
    ],
  },
  {
    id: "account",
    title: "2. Account Registration & Security",
    content: [
      "To access certain features, you must create an account. You agree to provide accurate, complete, and current information during registration and to keep your account information updated.",
      "You are solely responsible for maintaining the confidentiality of your account credentials, including your password. You agree to notify us immediately of any unauthorized use of your account.",
      "We reserve the right to suspend or terminate accounts that violate these Terms, engage in fraudulent activity, or pose a security risk to the platform or other users.",
      "You may not share, transfer, or sell your account to another person. Each account is for individual use only.",
    ],
  },
  {
    id: "u2coin",
    title: "3. u2Coin Virtual Currency",
    content: [
      "u2Coin is a virtual, in-platform currency used exclusively for educational and gamification purposes within U2Algo. u2Coin is NOT real money, cryptocurrency, or a financial instrument of any kind.",
      "u2Coin has no monetary value outside the platform. It cannot be exchanged, redeemed, or converted into real currency, cryptocurrency, or any other form of monetary value.",
      "u2Coin may be earned through educational activities, predictions, quizzes, and other platform interactions. The allocation, distribution, and rules governing u2Coin are determined solely by U2Algo and may change at any time.",
      "We reserve the right to adjust, reset, or modify u2Coin balances for any reason, including but not limited to system maintenance, abuse prevention, or platform updates. No refunds or compensation will be provided for any changes to u2Coin balances.",
    ],
  },
  {
    id: "trading-bot",
    title: "4. Trading Bot Services",
    content: [
      "IMPORTANT RISK DISCLAIMER: U2Algo provides AI-powered trading bot tools and market analysis features. These are provided as educational and analytical tools only. Nothing on this platform constitutes financial advice, investment advice, trading advice, or any other sort of professional advice.",
      "Cryptocurrency and financial markets are highly volatile and unpredictable. Past performance of any strategy, bot, or signal does not guarantee future results. You may lose some or all of your invested capital.",
      "You acknowledge and agree that: (a) you use trading bots and signals entirely at your own risk; (b) U2Algo does not guarantee any profits or protection from losses; (c) you are solely responsible for your trading decisions and any financial consequences thereof.",
      "U2Algo does not act as a broker, exchange, financial advisor, or fiduciary. We do not hold, manage, or have access to your exchange funds. All trades are executed through third-party exchanges using your own API keys.",
      "You are responsible for ensuring that your use of trading bots complies with all applicable laws and regulations in your jurisdiction, including tax reporting obligations.",
    ],
  },
  {
    id: "subscription",
    title: "5. Subscription Plans & Billing",
    content: [
      "U2Algo offers Free, Pro, and Premium subscription plans. Features available under each plan are described on our pricing page and may change over time.",
      "Paid subscriptions are billed on a recurring basis (monthly or annually) depending on the plan selected. You authorize us to charge your payment method for recurring fees until you cancel.",
      "You may cancel your subscription at any time. Cancellation takes effect at the end of the current billing period. No partial refunds are provided for unused portions of a billing cycle.",
      "We reserve the right to change subscription pricing with 30 days advance notice. Price changes will take effect at the start of the next billing cycle following the notice period.",
      "Free plan users are subject to daily usage limits (e.g., 3 strategies/day, 3 backtests/day, 3 predictions/day). These limits may be adjusted at our discretion.",
    ],
  },
  {
    id: "ip",
    title: "6. Intellectual Property",
    content: [
      "All content, features, and functionality of the Service, including but not limited to software, algorithms, designs, text, graphics, logos, and trademarks, are owned by U2Algo (AntiGravity Ventures) and are protected by international copyright, trademark, and other intellectual property laws.",
      "You are granted a limited, non-exclusive, non-transferable license to access and use the Service for personal, non-commercial purposes in accordance with these Terms.",
      "Trading strategies you create using the platform remain your intellectual property. However, you grant U2Algo a non-exclusive license to use anonymized, aggregated strategy performance data for platform improvement and research purposes.",
      "You may not reverse engineer, decompile, disassemble, or attempt to extract the source code of any part of the Service.",
    ],
  },
  {
    id: "privacy",
    title: "7. Privacy & Data Protection",
    content: [
      "Your use of the Service is also governed by our Privacy Policy, which is incorporated into these Terms by reference. Please review our Privacy Policy to understand our data collection and processing practices.",
      "We implement industry-standard security measures to protect your personal data, including encryption at rest (AES-256) and in transit (TLS 1.3).",
      "We comply with applicable data protection laws, including Thailand's Personal Data Protection Act (PDPA) 2022 and, where applicable, the European Union's General Data Protection Regulation (GDPR).",
      "Exchange API keys provided by users are encrypted using Fernet AES-256 encryption and are never stored in plaintext. We do not have access to your exchange account funds.",
    ],
  },
  {
    id: "liability",
    title: "8. Limitation of Liability",
    content: [
      "TO THE MAXIMUM EXTENT PERMITTED BY LAW, U2ALGO AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AND AGENTS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, OR TRADING LOSSES.",
      "Our total liability for any claim arising from or related to the Service shall not exceed the amount you paid to U2Algo in the twelve (12) months preceding the claim.",
      "We do not guarantee that the Service will be uninterrupted, error-free, or free of harmful components. The Service is provided on an \"AS IS\" and \"AS AVAILABLE\" basis without warranties of any kind.",
      "You acknowledge that trading bots, signals, and AI-generated strategies may contain errors, produce unexpected results, or fail to execute as intended. U2Algo shall not be liable for any trading losses resulting from the use of these features.",
    ],
  },
  {
    id: "termination",
    title: "9. Termination",
    content: [
      "You may terminate your account at any time by contacting support or through your account settings. Upon termination, your right to use the Service ceases immediately.",
      "We may suspend or terminate your account immediately and without notice if: (a) you violate these Terms; (b) we reasonably believe your actions may cause legal liability; (c) your account has been inactive for more than 12 months; or (d) we discontinue the Service.",
      "Upon termination: your u2Coin balance is forfeited (as it has no monetary value); your trading bots will be stopped; and your personal data will be handled in accordance with our Privacy Policy and applicable data retention laws.",
      "Sections relating to Intellectual Property, Limitation of Liability, and Governing Law survive termination of these Terms.",
    ],
  },
  {
    id: "governing-law",
    title: "10. Governing Law",
    content: [
      "These Terms shall be governed by and construed in accordance with the laws of the Kingdom of Thailand, without regard to its conflict of law provisions.",
      "Any disputes arising from or relating to these Terms or the Service shall be subject to the exclusive jurisdiction of the courts of Phuket, Thailand.",
      "If any provision of these Terms is found to be unenforceable or invalid, that provision shall be modified to the minimum extent necessary to make it enforceable, and the remaining provisions shall continue in full force and effect.",
      "Our failure to enforce any right or provision of these Terms shall not constitute a waiver of such right or provision.",
    ],
  },
  {
    id: "contact",
    title: "11. Contact Information",
    content: [
      "For questions, concerns, or requests regarding these Terms of Service, you may contact us through the following channels:",
      "Email: support@u2algo.com | Website: https://u2algo.com/contact",
      "AntiGravity Ventures, Phuket, Thailand. We aim to respond to all inquiries within 3 business days.",
    ],
  },
];

export default function TermsOfServicePage() {
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    setOpenSections(new Set(SECTIONS.map((s) => s.id)));
  };

  const collapseAll = () => {
    setOpenSections(new Set());
  };

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-12 sm:px-6">
        <div className="flex gap-12">
          {/* Sidebar TOC - desktop only */}
          <aside className="hidden lg:block w-52 shrink-0">
            <div className="sticky top-24">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-4">
                Contents
              </p>
              <nav className="space-y-1.5">
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      if (!openSections.has(s.id)) toggle(s.id);
                      document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="block text-left text-xs text-slate-500 hover:text-white transition-colors w-full truncate"
                  >
                    {s.title}
                  </button>
                ))}
              </nav>
            </div>
          </aside>

          {/* Main content */}
          <div className="flex-1 max-w-3xl">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 mb-8 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              Home
            </Link>

            <h1 className="text-2xl font-bold text-white sm:text-3xl font-display">Terms of Service</h1>
            <p className="mt-2 text-sm text-slate-400">
              These terms govern your use of U2Algo. By accessing or using the site, you agree to these terms.
            </p>
            <p className="mt-1 text-xs text-slate-400 font-mono">
              Last updated: March 2026
            </p>

            {/* Expand/Collapse controls */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={expandAll}
                className="text-xs text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors"
              >
                Expand all
              </button>
              <span className="text-slate-500">|</span>
              <button
                onClick={collapseAll}
                className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
              >
                Collapse all
              </button>
            </div>

            {/* Accordion Sections */}
            <div className="mt-8 space-y-3">
              {SECTIONS.map((section) => {
                const isOpen = openSections.has(section.id);
                return (
                  <div
                    key={section.id}
                    id={section.id}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden transition-colors"
                  >
                    <button
                      onClick={() => toggle(section.id)}
                      className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <h2 className="text-sm font-semibold text-white">{section.title}</h2>
                      <svg
                        className={`w-4 h-4 text-slate-500 transition-transform duration-200 shrink-0 ml-4 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 space-y-3 text-sm leading-relaxed text-slate-400 border-t border-white/[0.04]">
                        <div className="pt-4" />
                        {section.content.map((paragraph, i) => (
                          <p key={i} className={paragraph === paragraph.toUpperCase() && paragraph.length > 50 ? "text-slate-300 font-medium" : ""}>
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer links */}
            <div className="mt-12 rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
              <h3 className="text-sm font-semibold text-white mb-3">Related Documents</h3>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/privacy-policy"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Privacy Policy
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Contact Us
                </Link>
              </div>
            </div>

            {/* Legal note */}
            <div className="mt-8 text-center">
              <p className="text-[10px] text-slate-400">
                U2Algo is operated by AntiGravity Ventures. Phuket, Thailand.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
