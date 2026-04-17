"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  hasAskedPermission,
} from "@/lib/notifications";

/* ------------------------------------------------------------------ */
/*  Notification Permission Banner — shows once, dismissible            */
/* ------------------------------------------------------------------ */

const BANNER_DISMISSED_KEY = "u2algo_notif_banner_dismissed";

export function NotificationBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Only show if: supported, not yet granted/denied, not dismissed, and we haven't asked
    if (!isNotificationSupported()) return;
    if (getNotificationPermission() !== "default") return;
    if (hasAskedPermission()) return;
    if (localStorage.getItem(BANNER_DISMISSED_KEY)) return;

    // Delay to avoid overwhelming first visit
    const timer = setTimeout(() => setShow(true), 10000);
    return () => clearTimeout(timer);
  }, []);

  const handleEnable = useCallback(async () => {
    await requestNotificationPermission();
    setShow(false);
  }, []);

  const handleDismiss = useCallback(() => {
    setShow(false);
    localStorage.setItem(BANNER_DISMISSED_KEY, "1");
  }, []);

  if (!show) return null;

  return (
    <div className="fixed top-20 right-4 z-50 max-w-sm animate-slide-up">
      <div className="rounded-lg border border-[#00f0ff]/20 bg-[#0d1117]/95 backdrop-blur-xl shadow-2xl shadow-[#00f0ff]/10 p-4">
        <div className="flex items-start gap-3">
          <div className="text-2xl">🔔</div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-white mb-1 font-display">
              Enable Signal Notifications?
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Get instant alerts when AI agents detect new trade signals.
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={handleEnable}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#00f0ff] text-white hover:bg-[#00f0ff]/80 transition-colors"
              >
                Enable
              </button>
              <button
                onClick={handleDismiss}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.02] transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-slate-400 hover:text-white transition-colors text-sm"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}
