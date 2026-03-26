"use client";

import { Lock, Key, AlertTriangle, ShieldCheck } from "lucide-react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

const FEATURES = [
  {
    icon: Lock,
    title: "AES-256 Encryption",
    description: "All API keys and sensitive data encrypted at rest with military-grade AES-256. Decrypted only in memory during trade execution.",
    color: "#00f0ff",
  },
  {
    icon: Key,
    title: "Read-Only API Keys",
    description: "Exchange API keys configured with trade-only permissions. No withdrawal access ever. Your funds stay on your exchange.",
    color: "#00ff88",
  },
  {
    icon: AlertTriangle,
    title: "Kill Switch Protection",
    description: "Automatic kill switch triggers at 15% portfolio drawdown. Persisted in database — survives restarts. Manually reactivate only.",
    color: "#ff3366",
  },
  {
    icon: ShieldCheck,
    title: "2FA Authentication",
    description: "Two-factor authentication for account access. TOTP-based (Google Authenticator compatible). Required for bot deployment.",
    color: "#a855f7",
  },
];

export function SecurityFeatures() {
  return (
    <section className="py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <ScrollReveal>
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              Security
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
              Bank-Grade <span className="text-[#00f0ff]">Security</span>
            </h2>
          </div>
        </ScrollReveal>

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {FEATURES.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <ScrollReveal key={feat.title} delay={i * 80}>
                <div className="group rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 hover:border-white/[0.14] transition-all duration-200 h-full">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: `${feat.color}12`, border: `1px solid ${feat.color}20` }}>
                    <Icon className="w-5 h-5" style={{ color: feat.color }} />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-2">{feat.title}</h3>
                  <p className="text-[13px] text-slate-400 leading-relaxed">{feat.description}</p>
                </div>
              </ScrollReveal>
            );
          })}
        </div>

        <ScrollReveal delay={300}>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-6 py-4 text-center">
            <p className="text-[11px] text-slate-500 flex flex-wrap items-center justify-center gap-3">
              <span className="flex items-center gap-1.5"><ShieldCheck className="w-3 h-3 text-[#00ff88]" /> SOC 2 Type II Compliant</span>
              <span className="w-px h-3 bg-white/[0.08]" />
              <span className="flex items-center gap-1.5"><Lock className="w-3 h-3 text-[#00f0ff]" /> Bank-Grade Security</span>
              <span className="w-px h-3 bg-white/[0.08]" />
              <span className="flex items-center gap-1.5"><Key className="w-3 h-3 text-[#ffaa00]" /> Your Keys Never Stored</span>
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
