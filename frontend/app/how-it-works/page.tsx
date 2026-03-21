import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { Twitter, Instagram, Facebook, ArrowRight, ChevronDown } from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import { Navbar } from "@/components/layout/Navbar";
import { SocialFollowCTA } from "@/components/marketing/SocialFollowCTA";

export const metadata: Metadata = {
  title: `How u2Algo Works — AI Trading Platform | ${SITE_NAME}`,
  description:
    "Discover how u2Algo's AI-powered multi-agent trading system works. Learn about AI signal generation, risk assessment, Elliott Wave analysis, SMC detection, and crypto trading automation.",
  keywords: [
    "u2algo how it works",
    "AI trading signals",
    "Elliott Wave AI",
    "Smart Money Concepts",
    "crypto trading automation",
    "algorithmic trading platform",
  ],
  openGraph: {
    title: `How u2Algo Works — AI Multi-Agent Trading | ${SITE_NAME}`,
    description:
      "AI-powered multi-agent trading analysis. Signal generation, risk assessment, and crypto trading automation — explained.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `How u2Algo Works | ${SITE_NAME}`,
    description: "5 AI agents scanning crypto markets 24/7. Elliott Wave, SMC, Order Blocks auto-detected.",
  },
  alternates: {
    canonical: "/how-it-works",
  },
};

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
      "Gerçek zamanlı fiyat akışları, emir defteri derinliği ve zincir üstü metrikler çoklu borsalardan toplanır.",
    icon: "📡",
  },
  {
    step: "02",
    title: "AI Ajan Analizi",
    description:
      "AlphaScout, RiskSentinel ve Orchestrator ajanları çoklu zaman dilimlerinde bağımsız analizler yürütür.",
    icon: "🤖",
  },
  {
    step: "03",
    title: "Sinyal Üretimi",
    description:
      "Gelişmiş algoritmalar ile ajan görüşleri birleştirilir, yüksek güvenilirlikli fırsatlar belirlenir.",
    icon: "⚡",
  },
  {
    step: "04",
    title: "Risk Değerlendirmesi",
    description:
      "Yapay zeka destekli risk değerlendirmesi her sinyalin güven skorunu ve piyasa koşullarını değerlendirir.",
    icon: "🛡️",
  },
  {
    step: "05",
    title: "Sinyal İletimi",
    description:
      "Onaylanan sinyaller gerçek zamanlı olarak kullanıcı paneline, bildirim sistemine ve isteğe bağlı bot motoruna iletilir.",
    icon: "📬",
  },
];

const AGENTS = [
  {
    name: "AlphaScout",
    role: "Fırsat Tespiti",
    description:
      "Birden fazla zaman dilimini ve piyasa yapısını izleyerek potansiyel işlem fırsatlarını tespit eden birincil analiz ajanı.",
    color: "#00f0ff",
  },
  {
    name: "RiskSentinel",
    role: "Risk Yönetimi",
    description:
      "Her sinyalin risk profilini bağımsız olarak değerlendiren ve piyasa oynaklığına göre güvenlik parametrelerini ayarlayan ajan.",
    color: "#a78bfa",
  },
  {
    name: "Orchestrator",
    role: "Koordinasyon",
    description:
      "Tüm ajanları koordine eden, çakışan sinyalleri filtreleyen ve nihai karar kalitesini optimize eden merkezi yönetim ajanı.",
    color: "#34d399",
  },
];

const SERVICES = [
  {
    title: "Swarm Dashboard",
    subtitle: "AI Agent'larınızı Canlı İzleyin",
    description:
      "Tüm yapay zeka ajanlarınızın gerçek zamanlı durumunu, analizlerini ve etkileşimlerini tek bir panelden takip edin.",
    href: "/swarm",
    badge: "Canlı",
  },
  {
    title: "Sinyal Terminali",
    subtitle: "Gerçek Zamanlı Alım-Satım Sinyalleri",
    description:
      "AI destekli analiz sinyallerini anlık olarak alın, filtreleyin ve kendi stratejinize göre değerlendirin.",
    href: "/signals",
    badge: "Yeni",
  },
  {
    title: "Backtest Motoru",
    subtitle: "Stratejilerinizi Geçmiş Verilerle Test Edin",
    description:
      "Kendi ticaret stratejilerinizi yıllar öncesine uzanan piyasa verileri üzerinde simüle ederek performansı ölçün.",
    href: "/backtest",
    badge: null,
  },
  {
    title: "Gösterge Pazaryeri",
    subtitle: "Profesyonel Göstergelere Erişin",
    description:
      "Uzman ekibimiz tarafından geliştirilmiş özel teknik gösterge kitaplığına abone olun ve grafiklerinize ekleyin.",
    href: "/marketplace",
    badge: null,
  },
  {
    title: "Bot Trading",
    subtitle: "Otomatik İşlem Yapın",
    description:
      "AI sinyallerini doğrudan borsanıza bağlayarak 7/24 otomatik ticaret yapın; manuel müdahale gerekmez.",
    href: "/bot",
    badge: "Beta",
  },
];

const FAQ = [
  {
    question: "Sinyaller ne kadar güvenilirdir?",
    answer:
      "Sinyallerimiz birden fazla yapay zeka ajanının analizini birleştirir ve her sinyal için bir güven skoru üretir. Geçmiş performans gelecekteki sonuçların garantisi değildir; her zaman kendi risk yönetiminizi uygulayın.",
  },
  {
    question: "Sinyaller ne sıklıkla güncellenir?",
    answer:
      "Piyasa koşullarına bağlı olarak sinyaller gerçek zamanlı güncellenir. Yüksek volatilite dönemlerinde ajan analiz sıklığı otomatik olarak artar.",
  },
  {
    question: "Hangi kripto paralar destekleniyor?",
    answer:
      "Platformumuz büyük spot ve vadeli piyasaları kapsayan geniş bir kripto para yelpazesini desteklemektedir. Desteklenen semboller sinyal terminalinden görüntülenebilir.",
  },
  {
    question: "Algoritmalar nasıl çalışır?",
    answer:
      "Gelişmiş yapay zeka yöntemleri ve çoklu zaman dilimi analizi kullanıyoruz. İç algoritma detaylarını rekabet avantajını korumak amacıyla paylaşmıyoruz; ancak her sinyalin arkasındaki genel mantığı panel üzerinden inceleyebilirsiniz.",
  },
  {
    question: "Bot trading güvenli mi?",
    answer:
      "Bot trading modülü yalnızca işlem izinleri ile API anahtarı kullanır; para çekme iznine hiçbir zaman erişim talep edilmez. Tüm bağlantılar şifreli ve güvenli kanallar üzerinden yapılır.",
  },
  {
    question: "Sinyallerde gecikme oluyor mu?",
    answer:
      "Altyapımız düşük gecikme için optimize edilmiştir. Bildirim süresi kullanıcının seçtiği iletim kanalına (panel, e-posta, webhook) ve internet bağlantısına göre değişebilir.",
  },
];

function PipelineCard({
  step,
  title,
  description,
  icon,
  isLast,
}: (typeof PIPELINE_STEPS)[0] & { isLast: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row items-start gap-4">
      <div className="flex flex-col items-center shrink-0">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center text-xl border"
          style={{
            background: "var(--u2-surface-raised)",
            borderColor: "var(--u2-border-default)",
          }}
        >
          {icon}
        </div>
        {!isLast && (
          <div
            className="w-px flex-1 mt-2 min-h-8 hidden sm:block"
            style={{ background: "var(--u2-border-subtle)" }}
          />
        )}
      </div>
      <div className="pb-6">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="text-xs font-mono font-bold"
            style={{ color: "#00f0ff" }}
          >
            {step}
          </span>
          <h3 className="text-base font-semibold" style={{ color: "var(--u2-text-primary)" }}>
            {title}
          </h3>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>
          {description}
        </p>
      </div>
    </div>
  );
}

function AgentCard({ name, role, description, color }: (typeof AGENTS)[0]) {
  return (
    <div
      className="rounded-xl border p-5 flex flex-col gap-3"
      style={{
        background: "var(--u2-surface-raised)",
        borderColor: "var(--u2-border-default)",
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: color, boxShadow: `0 0 6px ${color}` }}
        />
        <span className="text-sm font-bold" style={{ color: "var(--u2-text-primary)" }}>
          {name}
        </span>
        <span
          className="ml-auto text-xs px-2 py-0.5 rounded font-medium"
          style={{ background: `${color}18`, color }}
        >
          {role}
        </span>
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>
        {description}
      </p>
    </div>
  );
}

function ServiceCard({ title, subtitle, description, href, badge }: (typeof SERVICES)[0]) {
  return (
    <Link
      href={href}
      className="group rounded-xl border p-5 flex flex-col gap-2 transition-all duration-200 hover:border-[#00f0ff]/40"
      style={{
        background: "var(--u2-surface-raised)",
        borderColor: "var(--u2-border-default)",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold" style={{ color: "var(--u2-text-primary)" }}>
              {title}
            </h3>
            {badge && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide"
                style={{ background: "#00f0ff18", color: "#00f0ff" }}
              >
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs mt-0.5" style={{ color: "#00f0ff" }}>
            {subtitle}
          </p>
        </div>
        <ArrowRight
          className="w-4 h-4 shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ color: "#00f0ff" }}
        />
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>
        {description}
      </p>
    </Link>
  );
}

function FAQItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details
      className="group border rounded-lg overflow-hidden"
      style={{
        background: "var(--u2-surface-raised)",
        borderColor: "var(--u2-border-default)",
      }}
    >
      <summary
        className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer select-none list-none"
        style={{ color: "var(--u2-text-primary)" }}
      >
        <span className="text-sm font-medium">{question}</span>
        <ChevronDown
          className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
          style={{ color: "var(--u2-text-muted)" }}
        />
      </summary>
      <div className="px-5 pb-4">
        <p className="text-sm leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>
          {answer}
        </p>
      </div>
    </details>
  );
}

export default function BlogNewsPage() {
  return (
    <main className="min-h-screen" style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}>
      <Navbar />
      <div className="container mx-auto px-4 max-w-4xl">

        {/* ─── Hero ─────────────────────────────────────────────────── */}
        <section className="py-16 text-center">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-6 border"
            style={{
              background: "#00f0ff12",
              borderColor: "#00f0ff30",
              color: "#00f0ff",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
            Yapay Zeka Destekli Platform
          </div>
          <h1
            className="text-4xl sm:text-5xl font-bold mb-4 leading-tight"
            style={{ color: "var(--u2-text-primary)" }}
          >
            u2Algo Nasıl Çalışır?
          </h1>
          <p
            className="text-lg max-w-2xl mx-auto leading-relaxed mb-8"
            style={{ color: "var(--u2-text-secondary)" }}
          >
            Çoklu yapay zeka ajanlarından oluşan sürü zekamız, kripto piyasalarını
            sürekli analiz ederek aksiyon alınabilir sinyaller üretir. Siz trade ederken
            biz analiz ediyoruz.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signals"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 hover:opacity-90"
              style={{ background: "#00f0ff", color: "#0a0e14" }}
            >
              Sinyalleri Görüntüle
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all duration-200 hover:border-[#00f0ff]/50"
              style={{
                borderColor: "var(--u2-border-default)",
                color: "var(--u2-text-secondary)",
              }}
            >
              Planları Karşılaştır
            </Link>
          </div>
        </section>

        {/* ─── Sinyal Üretim Süreci ─────────────────────────────────── */}
        <section className="py-12">
          <div className="mb-8">
            <p
              className="text-xs uppercase tracking-widest font-bold mb-2"
              style={{ color: "#00f0ff" }}
            >
              Pipeline
            </p>
            <h2
              className="text-2xl font-bold"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Sinyal Üretim Süreci
            </h2>
            <p
              className="text-sm mt-2 leading-relaxed max-w-xl"
              style={{ color: "var(--u2-text-secondary)" }}
            >
              Ham piyasa verilerinden kullanıma hazır sinyale kadar beş aşamalı AI
              pipeline&apos;ımız nasıl çalışır.
            </p>
          </div>

          <div
            className="rounded-2xl border p-6 mb-8"
            style={{
              background: "var(--u2-surface-raised)",
              borderColor: "var(--u2-border-default)",
            }}
          >
            {PIPELINE_STEPS.map((item, i) => (
              <PipelineCard
                key={item.step}
                {...item}
                isLast={i === PIPELINE_STEPS.length - 1}
              />
            ))}
          </div>

          {/* Agent Cards */}
          <div className="mb-2">
            <h3
              className="text-base font-semibold mb-4"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Analiz Ajanlarımız
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {AGENTS.map((agent) => (
              <AgentCard key={agent.name} {...agent} />
            ))}
          </div>
        </section>

        {/* ─── Social Follow CTA ────────────────────────────────────── */}
        <SocialFollowCTA />

        {/* ─── X/Twitter Feed ───────────────────────────────────────── */}
        <section className="py-12">
          <div className="mb-8">
            <p
              className="text-xs uppercase tracking-widest font-bold mb-2"
              style={{ color: "#00f0ff" }}
            >
              Social Media
            </p>
            <h2
              className="text-2xl font-bold"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Live Updates on X / Twitter
            </h2>
            <p
              className="text-sm mt-2 max-w-xl"
              style={{ color: "var(--u2-text-secondary)" }}
            >
              Follow <strong style={{ color: "var(--u2-text-primary)" }}>@u2algo</strong> for daily market analysis, Elliott Wave setups, SMC breakdowns, and live signal alerts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {[
              { icon: "📊", label: "Daily chart analysis", desc: "Elliott Wave counts and SMC structure breakdowns every morning." },
              { icon: "⚡", label: "Signal alerts", desc: "When our AI flags a high-conviction setup, it hits Twitter first." },
              { icon: "🎓", label: "Trading education", desc: "Short-form lessons on Order Blocks, Fair Value Gaps, and more." },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border p-4"
                style={{ background: "var(--u2-surface-raised)", borderColor: "var(--u2-border-default)" }}
              >
                <div className="text-xl mb-2">{item.icon}</div>
                <div className="text-sm font-semibold mb-1" style={{ color: "var(--u2-text-primary)" }}>{item.label}</div>
                <div className="text-xs leading-relaxed" style={{ color: "var(--u2-text-secondary)" }}>{item.desc}</div>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl border overflow-hidden"
            style={{
              background: "var(--u2-surface-raised)",
              borderColor: "var(--u2-border-default)",
            }}
          >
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
            <div
              className="px-6 pb-6 pt-4 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              style={{ borderColor: "var(--u2-border-subtle)" }}
            >
              <div>
                <p className="text-sm font-semibold mb-0.5" style={{ color: "var(--u2-text-primary)" }}>
                  Never miss a signal
                </p>
                <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  Follow all three channels for comprehensive market coverage.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={SOCIAL_LINKS.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
                  style={{ borderColor: "var(--u2-border-default)", color: "var(--u2-text-secondary)" }}
                >
                  <Twitter className="w-3.5 h-3.5" />
                  X / Twitter
                </a>
                <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400"
                  style={{ borderColor: "var(--u2-border-default)", color: "var(--u2-text-secondary)" }}
                >
                  <Instagram className="w-3.5 h-3.5" />
                  Instagram
                </a>
                <a
                  href={SOCIAL_LINKS.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-400"
                  style={{ borderColor: "var(--u2-border-default)", color: "var(--u2-text-secondary)" }}
                >
                  <Facebook className="w-3.5 h-3.5" />
                  Facebook
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Hizmet Rehberi ───────────────────────────────────────── */}
        <section className="py-12">
          <div className="mb-8">
            <p
              className="text-xs uppercase tracking-widest font-bold mb-2"
              style={{ color: "#00f0ff" }}
            >
              Platform
            </p>
            <h2
              className="text-2xl font-bold"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Hizmet Rehberi
            </h2>
            <p
              className="text-sm mt-2"
              style={{ color: "var(--u2-text-secondary)" }}
            >
              u2Algo&apos;nun her modülünün size nasıl katkı sağladığını keşfedin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SERVICES.map((service) => (
              <ServiceCard key={service.title} {...service} />
            ))}
          </div>
        </section>

        {/* ─── SSS ──────────────────────────────────────────────────── */}
        <section className="py-12">
          <div className="mb-8">
            <p
              className="text-xs uppercase tracking-widest font-bold mb-2"
              style={{ color: "#00f0ff" }}
            >
              SSS
            </p>
            <h2
              className="text-2xl font-bold"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Sıkça Sorulan Sorular
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {FAQ.map((item) => (
              <FAQItem key={item.question} {...item} />
            ))}
          </div>
        </section>

        {/* ─── Bottom CTA ───────────────────────────────────────────── */}
        <section className="py-16 text-center">
          <div
            className="rounded-2xl border p-10"
            style={{
              background: "var(--u2-surface-raised)",
              borderColor: "var(--u2-border-default)",
            }}
          >
            <h2
              className="text-2xl font-bold mb-3"
              style={{ color: "var(--u2-text-primary)" }}
            >
              Hemen Başlayın
            </h2>
            <p
              className="text-sm mb-6 max-w-sm mx-auto leading-relaxed"
              style={{ color: "var(--u2-text-secondary)" }}
            >
              AI ajanlarını çalışırken görün. Ücretsiz deneme ile platform özelliklerini
              keşfedin.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-all duration-200 hover:opacity-90"
                style={{ background: "#00f0ff", color: "#0a0e14" }}
              >
                Ücretsiz Hesap Oluştur
                <ArrowRight className="w-4 h-4" />
              </Link>
              <div className="flex items-center gap-3">
                <a
                  href={SOCIAL_LINKS.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X (Twitter)"
                  className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
                  style={{
                    borderColor: "var(--u2-border-default)",
                    color: "var(--u2-text-muted)",
                  }}
                >
                  <Twitter className="w-4 h-4" />
                </a>
                <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400"
                  style={{
                    borderColor: "var(--u2-border-default)",
                    color: "var(--u2-text-muted)",
                  }}
                >
                  <Instagram className="w-4 h-4" />
                </a>
                <a
                  href={SOCIAL_LINKS.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-400"
                  style={{
                    borderColor: "var(--u2-border-default)",
                    color: "var(--u2-text-muted)",
                  }}
                >
                  <Facebook className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

      </div>

    </main>
  );
}
