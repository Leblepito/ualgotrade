"use client";

import { useState, useEffect } from "react";
import { postApi } from "@/lib/fetcher";

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemSlug: string;
  itemName: string;
  priceUsd: number;
  category: string;
  onSuccess: () => void;
}

export function PurchaseModal({
  isOpen,
  onClose,
  itemSlug,
  itemName,
  priceUsd,
  category,
  onSuccess: _onSuccess,
}: PurchaseModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCardPurchase = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await postApi<{ url?: string }>("/api/stripe/checkout", { itemSlug, itemType: category });
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div
        className="relative w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
      >
        {/* Top gradient line */}
        <div className="h-px w-full" style={{ background: "linear-gradient(90deg, #00f0ff, #0080ff)" }} />

        {/* Header */}
        <div className="flex items-start justify-between px-5 pt-5 pb-4" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <div>
            <h2 className="text-base font-bold leading-tight" style={{ color: "var(--u2-text-primary)" }}>
              Purchase
            </h2>
            <p className="text-sm mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
              {itemName}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--u2-surface-overlay)] disabled:opacity-50"
            style={{ color: "var(--u2-text-muted)" }}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Payment */}
        <div className="p-5 space-y-3">
          <div className="rounded-xl p-4 border" style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#635bff]/15 border border-[#635bff]/25 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-[#635bff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Pay with Card</span>
              </div>
              <span className="text-sm font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>${priceUsd}</span>
            </div>
            <p className="text-xs mt-1.5" style={{ color: "var(--u2-text-muted)" }}>
              Stripe · Secure checkout
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#ff3366]/20 bg-[#ff3366]/5 px-3 py-2.5">
              <svg className="w-4 h-4 text-[#ff3366] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <p className="text-xs text-[#ff3366]">{error}</p>
            </div>
          )}

          {/* CTA */}
          <button
            onClick={handleCardPurchase}
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] bg-[#635bff] text-white hover:bg-[#635bff]/90"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Redirecting to checkout…
              </span>
            ) : (
              "Continue to Checkout"
            )}
          </button>

          <p className="text-[10px] text-center" style={{ color: "var(--u2-text-muted)" }}>
            By purchasing you agree to our{" "}
            <a href="/terms-of-service" className="hover:underline">Terms of Service</a>
          </p>
        </div>
      </div>
    </div>
  );
}
