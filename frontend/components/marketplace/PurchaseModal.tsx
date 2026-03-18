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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      refreshWallet();
    }
  }, [isOpen, refreshWallet]);

  if (!isOpen) return null;

  const hasEnoughCoins = wallet ? wallet.balance >= coinPrice : false;

  const handleCoinPurchase = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  const handleCardPurchase = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className="relative w-full max-w-sm rounded-xl shadow-2xl"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: "var(--u2-text-primary)" }}>
              Purchase {itemName}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
              Choose your payment method
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)] transition-colors ml-4"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3">
          {/* U2Coin option */}
          <div
            className={`rounded-lg p-4 ${hasEnoughCoins ? "border-[#ffaa00]/30 bg-[#ffaa00]/5" : "border-[var(--u2-border-subtle)]"}`}
            style={{ border: `1px solid ${hasEnoughCoins ? "rgba(255,170,0,0.3)" : "var(--u2-border-subtle)"}` }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-[#ffaa00]">Pay with U2Coin</span>
              <span className="text-sm font-bold font-mono text-[#ffaa00]">{coinPrice.toLocaleString()} coins</span>
            </div>
            {wallet && (
              <p className="text-xs mb-3" style={{ color: "var(--u2-text-muted)" }}>
                Your balance: <span className={hasEnoughCoins ? "text-[#00ff88]" : "text-[#ff3366]"}>
                  {wallet.balance.toLocaleString()} coins
                </span>
              </p>
            )}
            <Button
              className="w-full bg-[#ffaa00] text-black font-bold hover:bg-[#ffaa00]/80 disabled:opacity-40"
              disabled={loading || !hasEnoughCoins}
              onClick={handleCoinPurchase}
            >
              {loading ? "Processing..." : hasEnoughCoins ? "Buy with U2Coin" : "Insufficient Balance"}
            </Button>
            {!hasEnoughCoins && wallet && (
              <p className="text-[10px] mt-2 text-center" style={{ color: "var(--u2-text-muted)" }}>
                Need {(coinPrice - wallet.balance).toLocaleString()} more coins —{" "}
                <a href="/wallet" className="text-[#ffaa00] hover:underline">Top up</a>
              </p>
            )}
          </div>

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-1" style={{ borderTop: "1px solid var(--u2-border-subtle)" }} />
            <span className="mx-3 text-xs" style={{ color: "var(--u2-text-muted)" }}>or</span>
            <div className="flex-1" style={{ borderTop: "1px solid var(--u2-border-subtle)" }} />
          </div>

          {/* Stripe option */}
          <div
            className="rounded-lg p-4"
            style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Pay with Card</span>
              <span className="text-sm font-bold font-mono" style={{ color: "var(--u2-text-primary)" }}>${priceUsd}</span>
            </div>
            <Button
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={handleCardPurchase}
            >
              {loading ? "Redirecting..." : "Continue to Checkout"}
            </Button>
          </div>

          {error && (
            <p className="text-xs text-center text-[#ff3366] pt-1">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
