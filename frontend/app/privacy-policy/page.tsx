import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "U2Algo privacy policy.",
  alternates: { canonical: "/privacy-policy" },
};

const SECTIONS = [
  {
    id: "data-we-collect",
    title: "Data We Collect",
    content:
      "When you create an account, we collect your email address and credentials. We may also collect technical data such as device information, IP address, and usage events to keep the service secure and reliable.",
  },
  {
    id: "how-we-use-data",
    title: "How We Use Data",
    content:
      "We use data to provide the service, authenticate users, prevent abuse, and improve performance and reliability.",
  },
  {
    id: "sharing",
    title: "Sharing",
    content:
      "We do not sell personal data. We may share limited data with service providers strictly to operate the platform, comply with law, or protect the service.",
  },
  {
    id: "retention",
    title: "Retention",
    content:
      "We retain data as long as needed to provide the service and meet legal or security obligations.",
  },
  {
    id: "your-choices",
    title: "Your Choices",
    content:
      "You can request access, correction, or deletion of your account data where applicable.",
  },
];

export default function PrivacyPolicyPage() {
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

            <h1 className="text-2xl font-bold text-white sm:text-3xl font-display">Privacy Policy</h1>
            <p className="mt-2 text-sm text-slate-400">
              This policy explains how U2Algo processes personal data when you use the site.
            </p>
            <p className="mt-1 text-xs text-slate-400 font-mono">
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
