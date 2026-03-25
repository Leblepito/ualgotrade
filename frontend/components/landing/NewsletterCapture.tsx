"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { trackEvent } from "@/lib/analytics";
import { postApi, ApiError } from "@/lib/fetcher";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { Mail, ArrowRight } from "lucide-react";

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
      await postApi("/api/newsletter/subscribe", { email: email.trim(), locale });
      setStatus("success");
      setEmail("");
      trackEvent("newsletter_subscribe");
    } catch (err) {
      setStatus("error");
      if (err instanceof ApiError && err.status === 409) {
        setErrorMsg(t("newsletter_error_exists"));
      } else if (err instanceof ApiError && err.status === 400) {
        setErrorMsg(t("newsletter_error_invalid"));
      } else {
        setErrorMsg(t("newsletter_error_invalid"));
      }
    }
  };

  return (
    <section className="py-20 px-4" style={{ background: "rgba(0, 240, 255, 0.01)" }}>
      <ScrollReveal>
        <div className="mx-auto max-w-3xl">
          <div className="relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 sm:p-12 overflow-hidden">
            {/* Subtle glow in corner */}
            <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full opacity-[0.06] pointer-events-none"
              style={{ background: "radial-gradient(circle, #00f0ff, transparent 60%)" }} aria-hidden="true" />

            <div className="relative z-10 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/15 mb-5">
                <Mail className="w-5 h-5 text-[#00f0ff]/70" strokeWidth={1.5} />
              </div>

              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white/90 tracking-tight mb-3">
                {t("newsletter_title")}
              </h2>
              <p className="text-white/35 mb-8 text-sm max-w-md mx-auto leading-relaxed">
                {t("newsletter_subtitle")}
              </p>

              {status === "success" ? (
                <div className="inline-flex items-center gap-2 text-[#00ff88] font-medium py-4 px-6 rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/15">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {t("newsletter_success")}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
                  <div className="relative flex-1">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setStatus("idle"); }}
                      placeholder={t("newsletter_placeholder")}
                      aria-label={t("newsletter_placeholder")}
                      aria-describedby={status === "error" ? "newsletter-error" : undefined}
                      className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[#00f0ff]/30 focus:bg-white/[0.05] transition-all"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="group px-6 py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white font-bold text-sm rounded-xl hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-[#00f0ff]/10"
                  >
                    {status === "loading" ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        {t("newsletter_submit")}
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {status === "error" && (
                <p id="newsletter-error" className="text-[#ff3366] text-sm mt-3">{errorMsg}</p>
              )}

              <p className="text-white/15 text-xs mt-5">
                {t("newsletter_privacy")}{" "}
                <a href="/privacy-policy" className="text-[#00f0ff]/40 hover:text-[#00f0ff]/70 transition-colors underline underline-offset-2">
                  Privacy Policy
                </a>
              </p>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
