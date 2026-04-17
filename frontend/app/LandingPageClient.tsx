"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { useI18n } from "@/lib/i18n/context";
import { useScrollReveal } from "@/hooks/useScrollReveal";

function Reveal({ children }: { children: ReactNode }) {
  const { ref, isVisible } = useScrollReveal(0.08);
  return (
    <div ref={ref} className={`transition-all duration-700 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
      {children}
    </div>
  );
}

/* ── Landing components ── */
import { HeroSection } from "@/components/landing/HeroSection";
import { PartnerLogoBanner } from "@/components/landing/PartnerLogoBanner";
import { LiveStatsBanner } from "@/components/landing/LiveStatsBanner";
import { FeatureCards } from "@/components/landing/FeatureCards";
import { ROICalculator } from "@/components/landing/ROICalculator";
import { ComparisonTable } from "@/components/landing/ComparisonTable";
import { DashboardPreview } from "@/components/landing/DashboardPreview";
import { VideoTestimonials } from "@/components/landing/VideoTestimonial";
import { SocialProofTicker } from "@/components/landing/SocialProofTicker";
import { FAQSection } from "@/components/landing/FAQSection";
import { CTABanner } from "@/components/landing/CTABanner";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { RiskDisclaimer } from "@/components/landing/RiskDisclaimer";

/* ── New visual components ── */
const MarketChartHero = dynamic(() => import("@/components/landing/MarketChartHero").then(m => m.MarketChartHero), { ssr: false });
const VideoShowcaseStrip = dynamic(() => import("@/components/landing/VideoShowcaseStrip").then(m => m.VideoShowcaseStrip), { ssr: false });

import { ArrowRight } from "lucide-react";

export function LandingPageClient() {
  const { t } = useI18n();
  const heroRef = useRef<HTMLDivElement>(null);
  const [pastHero, setPastHero] = useState(false);

  const handleHeroObserver = useCallback((entries: IntersectionObserverEntry[]) => {
    setPastHero(!entries[0].isIntersecting);
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleHeroObserver, { threshold: 0 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleHeroObserver]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--u2-hero-gradient-start, #050510)" }}>
      <Navbar />

      {/* 1. Hero */}
      <div ref={heroRef}>
        <HeroSection />
      </div>

      {/* 1.5 Animated Market Chart */}
      <MarketChartHero />

      {/* 1.6 Video Showcase Strip */}
      <VideoShowcaseStrip />

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 2. Partner Logos */}
      <PartnerLogoBanner />

      {/* 3. Live Stats */}
      <LiveStatsBanner />

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 4. Features */}
      <Reveal><FeatureCards /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 5. ROI Calculator */}
      <Reveal><ROICalculator /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 6. Comparison Table */}
      <Reveal><ComparisonTable /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 7. Dashboard Preview */}
      <Reveal><DashboardPreview /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 8. Video Testimonials */}
      <Reveal><VideoTestimonials /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 9. FAQ */}
      <Reveal><FAQSection /></Reveal>

      {/* Section divider */}
      <div className="h-12 sm:h-24" />

      {/* 10. CTA Banner */}
      <Reveal><CTABanner /></Reveal>

      {/* 12. Risk Disclaimer (after CTA — avoids dampening conversion) */}
      <RiskDisclaimer />

      {/* Trust Strip */}
      <TrustStrip />

      <Footer />

      {/* Social Proof Ticker (floating, bottom-left) */}
      <SocialProofTicker />

      {/* Mobile sticky CTA */}
      {pastHero && (
        <div
          className="fixed bottom-0 left-0 right-0 sm:hidden z-40 backdrop-blur-2xl border-t border-white/[0.06] px-4 py-3"
          style={{ backgroundColor: "rgba(5, 5, 16, 0.92)", paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Link
            href="/auth"
            className="block w-full px-6 py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white font-bold rounded-xl text-sm font-display flex items-center justify-center gap-2 shadow-lg shadow-[#00f0ff]/15"
            aria-label={t("land_cta_start")}
          >
            {t("land_cta_start")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
