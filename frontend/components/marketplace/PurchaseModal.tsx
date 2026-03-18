"use client";

import { useState, useEffect } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { Button } from "@/components/ui/Button";

const API_BASE = apiBaseUrl();

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemSlug: string;
  itemName: string;
  priceUsd: number;
  coinPrice: number;
  category: string;
  onSuccess: () => void;
}

type PaymentMethod = "coin" | "card";
type LoadingState = "idle" | "coin" | "card";

export function PurchaseModal({
  isOpen,
  onClose,
  itemSlug,
  itemName,
  priceUsd,
  coinPrice,
  category,
  onSuccess,
}: PurchaseModalProps) {
  const { data: wallet, refresh: refreshWallet } = useCoinBalance();
  const [loadingState, setLoadingState] = useState<LoadingState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PaymentMethod>("coin");

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setLoadingState("idle");
      refreshWallet();
    }
  }, [isOpen, refreshWallet]);

  if (!isOpen) return null;

  const hasEnoughCoins = wallet ? wallet.balance >= coinPrice : false;
  const isLoading = loadingState !== "idle";

  const handleCoinPurchase = async () => {
    setLoadingState("coin");
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/purchase-with-coins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ indicatorSlug: itemSlug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Purchase failed");
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purchase failed");
    } finally {
      setLoadingState("idle");
    }
  };

  const handleCardPurchase = async () => {
    setLoadingState("card");
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/stripe/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemSlug, itemType: category }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setLoadingState("idle");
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
        <div className="h-px w-full" style={{ background: "linear-gradient(90deg, #00f0ff, #ffaa00)" }} />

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
            disabled={isLoading}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--u2-surface-overlay)] disabled:opacity-50"
            style={{ color: "var(--u2-text-muted)" }}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Payment options */}
        <div className="p-5 space-y-3">
          {/* U2Coin option */}
          <button
            type="button"
            onClick={() => setSelected("coin")}
            className={`w-full text-left rounded-xl p-4 border-2 transition-all ${
              selected === "coin" ? "border-[#ffaa00]/50" : "border-[var(--u2-border-subtle)] hover:border-[#ffaa00]/20"
            }`}
            style={{
              background: selected === "coin" ? "rgba(255,170,0,0.05)" : "var(--u2-surface-overlay)",
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#ffaa00]/15 border border-[#ffaa00]/25 flex items-center justify-center">
                  <span className="text-sm">🪙</span>
                </div>
                <span className="text-sm font-semibold text-[#ffaa00]">Pay with U2Coin</span>
              </div>
              <div className="flex items-center gap-1.5">
                {selected === "coin" && (
                  <div className="w-4 h-4 rounded-full bg-[#ffaa00] flex items-center justify-center">
                    <svg className="w-2.5 h-2.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
                <span className="text-sm font-bold font-mono text-[#ffaa00]">{coinPrice.toLocaleString()}</span>
                <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>coins</span>
              </div>
            </div>
            {/* Balance indicator */}
            {wallet ? (
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Your balance</span>
                <span className={`text-xs font-semibold font-mono ${hasEnoughCoins ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {wallet.balance.toLocaleString()} coins
                </span>
              </div>
            ) : (
              <div className="h-3 w-24 rounded animate-pulse" style={{ background: "var(--u2-surface-raised)" }} />
            )}
            {!hasEnoughCoins && wallet && (
              <p className="text-[10px] mt-1.5" style={{ color: "var(--u2-text-muted)" }}>
                Need {(coinPrice - wallet.balance).toLocaleString()} more coins —{" "}
                <a href="/wallet" className="text-[#ffaa00] hover:underline font-medium">Top up wallet</a>
              </p>
            )}
          </button>

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-1" style={{ borderTop: "1px solid var(--u2-border-subtle)" }} />
            <span className="mx-3 text-xs font-medium" style={{ color: "var(--u2-text-muted)" }}>or</span>
            <div className="flex-1" style={{ borderTop: "1px solid var(--u2-border-subtle)" }} />
          </div>

          {/* Card option */}
          <button
            type="button"
            onClick={() => setSelected("card")}
            className={`w-full text-left rounded-xl p-4 border-2 transition-all ${
              selected === "card" ? "border-[#635bff]/50" : "border-[var(--u2-border-subtle)] hover:border-[#635bff]/20"
            }`}
            style={{
              background: selected === "card" ? "rgba(99,91,255,0.05)" : "var(--u2-surface-overlay)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#635bff]/15 border border-[#635bff]/25 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-[#635bff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Pay with Card</span>
              </div>
              <div className="flex items-center gap-1.5">
                {selected === "card" && (
                  <div className="w-4 h-4 rounded-full bg-[#635bff] flex items-center justify-center">
                    <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
                <span className="text-sm font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>${priceUsd}</span>
              </div>
            </div>
            <p className="text-xs mt-1.5" style={{ color: "var(--u2-text-muted)" }}>
              Stripe · Secure checkout
            </p>
          </button>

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
            onClick={selected === "coin" ? handleCoinPurchase : handleCardPurchase}
            disabled={isLoading || (selected === "coin" && !hasEnoughCoins)}
            className={`w-full py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] ${
              selected === "coin"
                ? "bg-[#ffaa00] text-black hover:bg-[#ffaa00]/90"
                : "bg-[#635bff] text-white hover:bg-[#635bff]/90"
            }`}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                {loadingState === "card" ? "Redirecting to checkout…" : "Processing…"}
              </span>
            ) : selected === "coin" ? (
              hasEnoughCoins ? "Buy with U2Coin" : "Insufficient Balance"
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
