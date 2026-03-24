"use client";
import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { setConsent } from "@/lib/analytics";

export function CookieConsent() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("u2algo_cookie_consent");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!consent) setShow(true);
  }, []);

  useEffect(() => {
    if (!show) return;
    const dialog = document.querySelector("[data-cookie-consent]") as HTMLElement;
    if (!dialog) return;
    const focusable = dialog.querySelectorAll("button") as NodeListOf<HTMLElement>;
    focusable[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [show]);

  if (!show) return null;

  const handleAccept = () => {
    setConsent(true);
    setShow(false);
    window.dispatchEvent(new Event("storage"));
  };

  const handleDecline = () => {
    setConsent(false);
    setShow(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      data-cookie-consent
      className="fixed bottom-0 inset-x-0 z-50 p-4 bg-slate-900/95 backdrop-blur border-t border-white/10"
    >
      <div className="mx-auto max-w-4xl flex flex-col sm:flex-row items-center gap-4">
        <p className="text-sm text-slate-400 flex-1">
          {t("cookie_consent_text")}
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleDecline}
            className="px-4 py-2 text-sm text-slate-400 border border-white/10 rounded-lg hover:bg-white/5 transition"
          >
            {t("cookie_decline")}
          </button>
          <button
            onClick={handleAccept}
            className="px-4 py-2 text-sm text-white bg-gradient-to-r from-[#00f0ff] to-[#0080ff] rounded-lg hover:opacity-90 transition"
          >
            {t("cookie_accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
