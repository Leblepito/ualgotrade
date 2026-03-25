"use client";

import Link from "next/link";
import Script from "next/script";
import { Twitter, Instagram, Facebook, ArrowRight, ChevronDown, Radio, BrainCircuit, Zap, Shield, Send, BarChart3, Bot, Target } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { SocialFollowCTA } from "@/components/marketing/SocialFollowCTA";
import { MeshGradient } from "@/components/shared/MeshGradient";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

const SOCIAL_LINKS = {
  twitter: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "https://x.com/u2algo",
  instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://instagram.com/u2algo",
  facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://facebook.com/u2algo",
};

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Piyasa Verisi Toplama",
    description:
      "Gercek zamanli fiyat akislari, emir defteri derinligi ve zincir ustu metrikler coklu borsalardan toplanir.",
    icon: Radio,
    color: "from-[#00f0ff] to-blue-500",
    iconColor: "text-[#00f0ff]/70",
  },
  {
    step: "02",
    title: "AI Ajan Analizi",
    description:
      "AlphaScout, RiskSentinel ve Orchestrator ajanlari coklu zaman dilimlerinde bagimsiz analizler yurutur.",
    icon: BrainCircuit,
    color: "from-blue-500 to-violet-500",
    iconColor: "text-blue-400/70",
  },
  {
    step: "03",
    title: "Sinyal Uretimi",
    description:
      "Gelismis algoritmalar ile ajan gorusleri birlestirilir, yuksek guvenilirlikli firsatlar belirlenir.",
    icon: Zap,
    color: "from-violet-500 to-pink-500",
    iconColor: "text-violet-400/70",
  },
  {
    step: "04",
    title: "Risk Degerlendirmesi",
    description:
      "Yapay zeka destekli risk degerlendirmesi her sinyalin guven skorunu ve piyasa kosullarini degerlendirir.",
    icon: Shield,
    color: "from-pink-500 to-amber-500",
    iconColor: "text-amber-400/70",
  },
  {
    step: "05",
    title: "Sinyal Iletimi",
    description:
      "Onaylanan sinyaller gercek zamanli olarak kullanici paneline, bildirim sistemine ve istege bagli bot motoruna iletilir.",
    icon: Send,
    color: "from-amber-500 to-emerald-500",
    iconColor: "text-emerald-400/70",
  },
];

const AGENTS = [
  {
    name: "AlphaScout",
    role: "Firsat Tespiti",
    description:
      "Birden fazla zaman dilimini ve piyasa yapisini izleyerek potansiyel islem firsatlarini tespit eden birincil analiz ajani.",
    color: "#00f0ff",
    icon: Target,
  },
  {
    name: "RiskSentinel",
    role: "Risk Yonetimi",
    description:
      "Her sinyalin risk profilini bagimsiz olarak degerlendiren ve piyasa oynakligina gore guvenlik parametrelerini ayarlayan ajan.",
    color: "#a78bfa",
    icon: Shield,
  },
  {
    name: "Orchestrator",
    role: "Koordinasyon",
    description:
      "Tum ajanlari koordine eden, cakisan sinyalleri filtreleyen ve nihai karar kalitesini optimize eden merkezi yonetim ajani.",
    color: "#34d399",
    icon: BrainCircuit,
  },
];

const SERVICES = [
  {
    title: "Swarm Dashboard",
    subtitle: "AI Agent'larinizi Canli Izleyin",
    description:
      "Tum yapay zeka ajanlarinizin gercek zamanli durumunu, analizlerini ve etkilesimlerini tek bir panelden takip edin.",
    href: "/swarm",
    badge: "Canli",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  },
  {
    title: "Sinyal Terminali",
    subtitle: "Gercek Zamanli Alim-Satim Sinyalleri",
    description:
      "AI destekli analiz sinyallerini anlik olarak alin, filtreleyin ve kendi stratejinize gore degerlendirin.",
    href: "/signals",
    badge: "Yeni",
    badgeColor: "bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/20",
  },
  {
    title: "Backtest Motoru",
    subtitle: "Stratejilerinizi Gecmis Verilerle Test Edin",
    description:
      "Kendi ticaret stratejilerinizi yillar oncesine uzanan piyasa verileri uzerinde simule ederek performansi olcun.",
    href: "/backtest",
    badge: null,
    badgeColor: "",
  },
  {
    title: "Gosterge Pazaryeri",
    subtitle: "Profesyonel Gostergelere Erisin",
    description:
      "Uzman ekibimiz tarafindan gelistirilmis ozel teknik gosterge kutuphanesine abone olun ve grafiklerinize ekleyin.",
    href: "/marketplace",
    badge: null,
    badgeColor: "",
  },
  {
    title: "Bot Trading",
    subtitle: "Otomatik Islem Yapin",
    description:
      "AI sinyallerini dogrudan borsaniza baglayarak 7/24 otomatik ticaret yapin; manuel mudahale gerekmez.",
    href: "/bot",
    badge: "Beta",
    badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
];

const FAQ = [
  {
    question: "Sinyaller ne kadar guvenilirdir?",
    answer:
      "Sinyallerimiz birden fazla yapay zeka ajaninin analizini birlestirir ve her sinyal icin bir guven skoru uretir. Gecmis performans gelecekteki sonuclarin garantisi degildir; her zaman kendi risk yonetiminizi uygulayin.",
  },
  {
    question: "Sinyaller ne siklikla guncellenir?",
    answer:
      "Piyasa kosullarina bagli olarak sinyaller gercek zamanli guncellenir. Yuksek volatilite donemlerinde ajan analiz sikligi otomatik olarak artar.",
  },
  {
    question: "Hangi kripto paralar destekleniyor?",
    answer:
      "Platformumuz buyuk spot ve vadeli piyasalari kapsayan genis bir kripto para yelpazesini desteklemektedir. Desteklenen semboller sinyal terminalinden goruntulenebilir.",
  },
  {
    question: "Algoritmalar nasil calisir?",
    answer:
      "Gelismis yapay zeka yontemleri ve coklu zaman dilimi analizi kullaniyoruz. Ic algoritma detaylarini rekabet avantajini korumak amaciyla paylasmiyoruz; ancak her sinyalin arkasindaki genel mantigi panel uzerinden inceleyebilirsiniz.",
  },
  {
    question: "Bot trading guvenli mi?",
    answer:
      "Bot trading modulu yalnizca islem izinleri ile API anahtari kullanir; para cekme iznine hicbir zaman erisim talep edilmez. Tum baglantilar sifreli ve guvenli kanallar uzerinden yapilir.",
  },
  {
    question: "Sinyallerde gecikme oluyor mu?",
    answer:
      "Altyapimiz dusuk gecikme icin optimize edilmistir. Bildirim suresi kullanicinin sectigi iletim kanalina (panel, e-posta, webhook) ve internet baglantisina gore degisebilir.",
  },
];

export function HowItWorksClient() {
  return (
    <main className="min-h-screen" style={{ background: "var(--u2-hero-gradient-start, #050510)" }}>
      <Navbar />

      {/* ═══════ HERO ═══════ */}
      <section className="relative py-24 sm:py-32 text-center overflow-hidden">
        <MeshGradient />
        <div className="relative z-10 container mx-auto px-4 max-w-4xl">
          <ScrollReveal>
            <div
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[11px] font-semibold mb-8 border bg-[#00f0ff]/[0.04] border-[#00f0ff]/15 text-[#00f0ff]/70"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
              Yapay Zeka Destekli Platform
            </div>
          </ScrollReveal>

          <ScrollReveal delay={80}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold mb-6 leading-tight text-white tracking-tight">
              u2Algo Nasil{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-blue-400">
                Calisir?
              </span>
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={160}>
            <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-10 text-white/35">
              Coklu yapay zeka ajanlarindan olusan suru zekamiz, kripto piyasalarini
              surekli analiz ederek aksiyon alinabilir sinyaller uretir. Siz trade ederken
              biz analiz ediyoruz.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={240}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/signals"
                className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white transition-all hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 hover:shadow-2xl hover:shadow-[#00f0ff]/20"
              >
                Sinyalleri Goruntule
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold border border-white/[0.10] text-white/50 hover:text-white/80 hover:border-white/[0.20] hover:bg-white/[0.03] transition-all"
              >
                Planlari Karsilastir
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <div className="container mx-auto px-4 max-w-5xl">
        {/* ═══════ PIPELINE ═══════ */}
        <section className="py-16">
          <ScrollReveal>
            <div className="mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Pipeline
              </div>
              <h2 className="text-3xl font-display font-bold text-white/90 tracking-tight">
                Sinyal Uretim Sureci
              </h2>
              <p className="text-sm mt-3 leading-relaxed max-w-xl text-white/35">
                Ham piyasa verilerinden kullanima hazir sinyale kadar bes asamali AI
                pipeline&apos;imiz nasil calisir.
              </p>
            </div>
          </ScrollReveal>

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:p-8 mb-12">
            {PIPELINE_STEPS.map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 80}>
                <div className="flex items-start gap-5 group">
                  <div className="flex flex-col items-center shrink-0">
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.color} p-[1px] transition-transform group-hover:scale-105`}>
                      <div className="w-full h-full rounded-2xl bg-[#0a0a1a] flex items-center justify-center">
                        <item.icon className={`w-5 h-5 ${item.iconColor}`} strokeWidth={1.5} />
                      </div>
                    </div>
                    {i < PIPELINE_STEPS.length - 1 && (
                      <div className="w-px flex-1 mt-2 min-h-6 bg-gradient-to-b from-white/[0.08] to-transparent" />
                    )}
                  </div>
                  <div className="pb-8">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[10px] font-mono font-bold text-[#00f0ff]/50 tracking-wider">
                        {item.step}
                      </span>
                      <h3 className="text-base font-bold text-white/85 font-display">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-sm leading-relaxed text-white/35 max-w-lg">
                      {item.description}
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Agent Cards */}
          <ScrollReveal>
            <div className="mb-6">
              <h3 className="text-lg font-display font-bold text-white/85 mb-2">
                Analiz Ajanlarimiz
              </h3>
              <p className="text-sm text-white/30">Her ajan farkli bir analiz metodunda uzmanlasmistir.</p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {AGENTS.map((agent, i) => (
              <ScrollReveal key={agent.name} delay={i * 100}>
                <div className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 flex flex-col gap-4 hover:border-white/[0.12] transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ background: `${agent.color}10`, border: `1px solid ${agent.color}25` }}
                    >
                      <agent.icon className="w-5 h-5" style={{ color: agent.color }} strokeWidth={1.5} />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-white/85 font-display block">
                        {agent.name}
                      </span>
                      <span
                        className="text-[10px] font-semibold uppercase tracking-[0.1em]"
                        style={{ color: agent.color }}
                      >
                        {agent.role}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-white/35">
                    {agent.description}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* ═══════ Social Follow CTA ═══════ */}
        <SocialFollowCTA />

        {/* ═══════ X/Twitter Feed ═══════ */}
        <section className="py-16">
          <ScrollReveal>
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Social Media
              </div>
              <h2 className="text-2xl font-display font-bold text-white/90 tracking-tight">
                Live Updates on X / Twitter
              </h2>
              <p className="text-sm mt-2 max-w-xl text-white/35">
                Follow <strong className="text-white/60">@u2algo</strong> for daily market analysis, Elliott Wave setups, SMC breakdowns, and live signal alerts.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {[
              { icon: BarChart3, label: "Daily chart analysis", desc: "Elliott Wave counts and SMC structure breakdowns every morning.", color: "text-[#00f0ff]/60" },
              { icon: Zap, label: "Signal alerts", desc: "When our AI flags a high-conviction setup, it hits Twitter first.", color: "text-amber-400/60" },
              { icon: Bot, label: "Trading education", desc: "Short-form lessons on Order Blocks, Fair Value Gaps, and more.", color: "text-violet-400/60" },
            ].map((item, i) => (
              <ScrollReveal key={item.label} delay={i * 80}>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 hover:border-white/[0.12] transition-all">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mb-3">
                    <item.icon className={`w-4 h-4 ${item.color}`} strokeWidth={1.5} />
                  </div>
                  <div className="text-sm font-bold text-white/80 mb-1 font-display">{item.label}</div>
                  <div className="text-xs leading-relaxed text-white/30">{item.desc}</div>
                </div>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal delay={100}>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
              {/* Twitter/X embed widget */}
              <div className="p-6 min-h-[240px]">
                <Script
                  src="https://platform.twitter.com/widgets.js"
                  strategy="lazyOnload"
                  async
                />
                <a
                  className="twitter-timeline"
                  data-theme="dark"
                  data-tweet-limit="5"
                  data-chrome="noheader nofooter noborders transparent"
                  data-aria-polite="assertive"
                  href={SOCIAL_LINKS.twitter}
                >
                  Loading latest tweets from @u2algo...
                </a>
              </div>

              {/* CTA footer */}
              <div className="px-6 pb-6 pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-white/80 font-display mb-0.5">
                    Never miss a signal
                  </p>
                  <p className="text-xs text-white/25">
                    Follow all three channels for comprehensive market coverage.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {[
                    { href: SOCIAL_LINKS.twitter, icon: Twitter, label: "X / Twitter", hoverColor: "hover:border-[#00f0ff]/30 hover:bg-[#00f0ff]/[0.06] hover:text-[#00f0ff]" },
                    { href: SOCIAL_LINKS.instagram, icon: Instagram, label: "Instagram", hoverColor: "hover:border-pink-500/30 hover:bg-pink-500/[0.06] hover:text-pink-400" },
                    { href: SOCIAL_LINKS.facebook, icon: Facebook, label: "Facebook", hoverColor: "hover:border-blue-500/30 hover:bg-blue-500/[0.06] hover:text-blue-400" },
                  ].map((social) => (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-white/[0.08] bg-white/[0.02] text-white/35 transition-all duration-200 ${social.hoverColor}`}
                    >
                      <social.icon className="w-3.5 h-3.5" />
                      {social.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* ═══════ SERVICES ═══════ */}
        <section className="py-16">
          <ScrollReveal>
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Platform
              </div>
              <h2 className="text-2xl font-display font-bold text-white/90 tracking-tight">
                Hizmet Rehberi
              </h2>
              <p className="text-sm mt-2 text-white/35">
                u2Algo&apos;nun her modulunun size nasil katki sagladigini kesfedin.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SERVICES.map((service, i) => (
              <ScrollReveal key={service.title} delay={i * 80}>
                <Link
                  href={service.href}
                  className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 flex flex-col gap-3 transition-all duration-200 hover:border-[#00f0ff]/15 hover:shadow-lg hover:shadow-[#00f0ff]/[0.02]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white/85 font-display">
                          {service.title}
                        </h3>
                        {service.badge && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wide border ${service.badgeColor}`}>
                            {service.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1 text-[#00f0ff]/50">
                        {service.subtitle}
                      </p>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 shrink-0 mt-1 text-white/15 opacity-0 group-hover:opacity-100 group-hover:text-[#00f0ff]/50 transition-all group-hover:translate-x-0.5"
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-white/30">
                    {service.description}
                  </p>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* ═══════ FAQ ═══════ */}
        <section className="py-16">
          <ScrollReveal>
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                SSS
              </div>
              <h2 className="text-2xl font-display font-bold text-white/90 tracking-tight">
                Sikca Sorulan Sorular
              </h2>
            </div>
          </ScrollReveal>

          <div className="flex flex-col gap-3">
            {FAQ.map((item, i) => (
              <ScrollReveal key={item.question} delay={i * 60}>
                <details className="group border border-white/[0.06] rounded-xl overflow-hidden bg-white/[0.02] hover:border-white/[0.10] transition-all">
                  <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer select-none list-none text-white/80">
                    <span className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-[9px] font-mono text-white/25 font-bold shrink-0">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="text-sm font-medium">{item.question}</span>
                    </span>
                    <ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180 text-white/25" />
                  </summary>
                  <div className="px-5 pb-4 pl-14">
                    <p className="text-sm leading-relaxed text-white/35">
                      {item.answer}
                    </p>
                  </div>
                </details>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* ═══════ BOTTOM CTA ═══════ */}
        <section className="py-20 text-center">
          <ScrollReveal>
            <div className="relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-10 sm:p-14 overflow-hidden">
              {/* Glow */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 rounded-full opacity-[0.06] pointer-events-none"
                style={{ background: "radial-gradient(circle, #00f0ff, transparent 60%)" }} aria-hidden="true" />

              <div className="relative z-10">
                <h2 className="text-3xl font-display font-bold text-white/90 mb-4 tracking-tight">
                  Hemen Baslayin
                </h2>
                <p className="text-sm mb-8 max-w-sm mx-auto leading-relaxed text-white/35">
                  AI ajanlarini calisirken gorun. Ucretsiz deneme ile platform ozelliklerini
                  kesfedin.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link
                    href="/auth/register"
                    className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white transition-all hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15"
                  >
                    Ucretsiz Hesap Olustur
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <div className="flex items-center gap-2">
                    {[
                      { href: SOCIAL_LINKS.twitter, icon: Twitter, label: "X (Twitter)", hoverColor: "hover:border-[#00f0ff]/30 hover:bg-[#00f0ff]/[0.06] hover:text-[#00f0ff]" },
                      { href: SOCIAL_LINKS.instagram, icon: Instagram, label: "Instagram", hoverColor: "hover:border-pink-500/30 hover:bg-pink-500/[0.06] hover:text-pink-400" },
                      { href: SOCIAL_LINKS.facebook, icon: Facebook, label: "Facebook", hoverColor: "hover:border-blue-500/30 hover:bg-blue-500/[0.06] hover:text-blue-400" },
                    ].map((social) => (
                      <a
                        key={social.label}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={social.label}
                        className={`flex items-center justify-center w-10 h-10 rounded-xl border border-white/[0.08] bg-white/[0.02] text-white/25 transition-all duration-200 ${social.hoverColor}`}
                      >
                        <social.icon className="w-4 h-4" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </div>
    </main>
  );
}
