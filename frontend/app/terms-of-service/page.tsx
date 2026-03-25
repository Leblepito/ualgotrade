import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "U2Algo terms of service.",
  alternates: { canonical: "/terms-of-service" },
};

const SECTIONS = [
  {
    id: "service",
    title: "Service",
    content:
      "U2Algo provides a crypto charting, strategy generation, and AI-powered trading workbench. Content is for informational purposes only and is not financial advice.",
  },
  {
    id: "accounts",
    title: "Accounts",
    content:
      "You are responsible for maintaining the confidentiality of your account and for all activity under your account.",
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    content:
      "Do not misuse the service, attempt to bypass security, or interfere with availability for others.",
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    content:
      "Markets are volatile. You assume all risk for decisions made using information from the service. We make no warranties regarding accuracy, completeness, or fitness for a particular purpose.",
  },
  {
    id: "contact",
    title: "Contact",
    content:
      "For questions about these terms, contact us through the channels provided on the site.",
  },
];

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-12 sm:px-6">
        <div className="flex gap-12">
          {/* Sidebar TOC - desktop only */}
          <aside className="hidden lg:block w-48 shrink-0">
            <div className="sticky top-24">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-4">
                Contents
              </p>
              <nav className="space-y-2">
                {SECTIONS.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block text-xs text-slate-500 hover:text-white transition-colors"
                  >
                    {s.title}
                  </a>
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
            <p className="mt-1 text-xs text-slate-600 font-mono">
              Last updated: March 2026
            </p>

            <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-300">
              {SECTIONS.map((s) => (
                <section key={s.id} id={s.id}>
                  <h2 className="text-base font-semibold text-white mb-2">{s.title}</h2>
                  <p className="text-slate-400">{s.content}</p>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
