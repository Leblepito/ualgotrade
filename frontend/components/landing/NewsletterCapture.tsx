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
        await res.json();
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
