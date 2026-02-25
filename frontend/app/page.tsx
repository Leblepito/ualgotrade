"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useI18n } from "@/lib/i18n/context";

/* ------------------------------------------------------------------ */
/*  Stats counter — animated number                                    */
/* ------------------------------------------------------------------ */

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <div className="text-3xl sm:text-4xl font-bold text-white font-space">{value}</div>
      <div className="text-xs sm:text-sm text-slate-400 mt-1">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feature card                                                        */
/* ------------------------------------------------------------------ */

function FeatureCard({ icon, title, desc, color }: { icon: string; title: string; desc: string; color: string }) {
  return (
    <div className="group relative rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-6 hover:border-cyan-500/20 hover:bg-slate-800/60 transition-all duration-300">
      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-2xl mb-4 shadow-lg`}>
        {icon}
      </div>
      <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Landing Page                                                        */
/* ------------------------------------------------------------------ */

export default function Home() {
  const { t } = useI18n();

  const features = [
    {
      icon: "🤖",
      title: t("land_feat_swarm"),
      desc: t("land_feat_swarm_desc"),
      color: "from-cyan-500/20 to-blue-500/20",
    },
    {
      icon: "📊",
      title: t("land_feat_smc"),
      desc: t("land_feat_smc_desc"),
      color: "from-violet-500/20 to-purple-500/20",
    },
    {
      icon: "🌊",
      title: t("land_feat_elliott"),
      desc: t("land_feat_elliott_desc"),
      color: "from-emerald-500/20 to-teal-500/20",
    },
    {
      icon: "🎯",
      title: t("land_feat_backtest"),
      desc: t("land_feat_backtest_desc"),
      color: "from-amber-500/20 to-orange-500/20",
    },
    {
      icon: "🎓",
      title: t("land_feat_edu"),
      desc: t("land_feat_edu_desc"),
      color: "from-pink-500/20 to-rose-500/20",
    },
    {
      icon: "⚡",
      title: t("land_feat_chat"),
      desc: t("land_feat_chat_desc"),
      color: "from-red-500/20 to-orange-500/20",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <section className="relative flex flex-col items-center justify-center px-4 pt-20 pb-16 sm:pt-28 sm:pb-24 overflow-hidden">
        {/* Glow bg */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-20 right-1/4 w-[300px] h-[300px] bg-violet-500/8 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/5 text-cyan-400 text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            {t("land_badge")}
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold font-space leading-tight">
            <span className="text-white">{t("land_hero_1")}</span>
            <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500">
              {t("land_hero_2")}
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
            {t("land_subtitle")}
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/auth"
              className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-sm hover:from-cyan-400 hover:to-blue-500 transition-all shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:scale-105"
            >
              {t("land_cta_start")}
            </Link>
            <Link
              href="/indicators"
              className="px-8 py-3.5 rounded-xl border border-white/10 bg-white/5 text-slate-200 font-semibold text-sm hover:bg-white/10 hover:border-white/20 transition-all"
            >
              {t("land_cta_demo")}
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-12 border-y border-white/5 bg-slate-900/30">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
          <Stat value="5" label={t("land_stat_agents")} />
          <Stat value="15+" label={t("land_stat_indicators")} />
          <Stat value="24/7" label={t("land_stat_analysis")} />
          <Stat value="6" label={t("land_stat_languages")} />
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold font-space text-white">
              {t("land_features_title")}
            </h2>
            <p className="mt-4 text-slate-400 max-w-2xl mx-auto">
              {t("land_features_sub")}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <FeatureCard key={i} {...f} />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-slate-900/30 border-y border-white/5">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold font-space text-white text-center mb-14">
            {t("land_how_title")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {[
              { step: "01", icon: "📝", title: t("land_how_1"), desc: t("land_how_1_desc") },
              { step: "02", icon: "🤖", title: t("land_how_2"), desc: t("land_how_2_desc") },
              { step: "03", icon: "🎯", title: t("land_how_3"), desc: t("land_how_3_desc") },
            ].map((s, i) => (
              <div key={i} className="text-center">
                <div className="text-5xl mb-4">{s.icon}</div>
                <div className="text-xs text-cyan-400 font-bold mb-2 tracking-wider">{t("land_step")} {s.step}</div>
                <h3 className="text-lg font-bold text-white mb-2">{s.title}</h3>
                <p className="text-sm text-slate-400">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold font-space text-white mb-6">
            {t("land_cta_title")}
          </h2>
          <p className="text-slate-400 mb-10 text-lg">
            {t("land_cta_sub")}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/auth"
              className="px-10 py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-base hover:from-cyan-400 hover:to-blue-500 transition-all shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:scale-105"
            >
              {t("land_cta_start")}
            </Link>
            <Link
              href="/pricing"
              className="px-10 py-4 rounded-xl border border-white/10 bg-white/5 text-slate-200 font-semibold text-base hover:bg-white/10 transition-all"
            >
              {t("land_cta_pricing")}
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
