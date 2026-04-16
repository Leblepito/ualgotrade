"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { useUser } from "@/hooks/useUser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

type Category = "bot" | "strategy" | "indicator";

interface PublishForm {
  title: string;
  description: string;
  category: Category;
  price: string;
  tags: string;
}

/* ------------------------------------------------------------------ */
/*  Page                                                                */
/* ------------------------------------------------------------------ */

export default function PublishPage() {
  const _router = useRouter();
  const { user, isLoading, isPro, isPremium } = useUser();
  const canPublish = isPro || isPremium;

  const [form, setForm] = useState<PublishForm>({
    title: "",
    description: "",
    category: "indicator",
    price: "0",
    tags: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setToast({ text: "Title is required.", type: "error" }); return; }
    if (!form.description.trim()) { setToast({ text: "Description is required.", type: "error" }); return; }

    setSubmitting(true);
    try {
      // Backend integration coming soon — POST /api/marketplace/publish
      // When available, send: { title, description, category, priceUsd: parseFloat(price), tags: tags.split(',').map(t=>t.trim()) }
      await new Promise((res) => setTimeout(res, 800)); // simulate
      setToast({ text: "Backend integration coming soon. Your form data has been captured.", type: "success" });
    } finally {
      setSubmitting(false);
    }
  };

  const field = (key: keyof PublishForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  if (isLoading) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
        <Navbar />
        <main className="flex-grow flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
        <Navbar />
        <main className="flex-grow flex flex-col items-center justify-center gap-4">
          <p className="text-lg font-bold" style={{ color: "var(--u2-text-primary)" }}>Sign in to publish</p>
          <Button render={<Link href="/auth" />}>Sign In</Button>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen" style={{ background: "var(--u2-surface-base)" }}>
      <Navbar />

      <main className="flex-grow">
        <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors hover:opacity-80"
              style={{ color: "var(--u2-text-muted)" }}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Marketplace
            </Link>

            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
                Publish a Product
              </h1>
              <Badge variant="outline" className={canPublish ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10" : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10"}>
                {canPublish ? (isPremium ? "Premium" : "Pro") : "Free"}
              </Badge>
            </div>
            <p className="mt-2 text-sm" style={{ color: "var(--u2-text-muted)" }}>
              Share your indicator, strategy, or bot with the u2Algo community.
            </p>
          </div>

          {/* Permission gate */}
          {!canPublish && (
            <Card className="mb-6" style={{ borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
              <CardContent className="pt-5 space-y-3">
                <div className="flex items-center gap-3">
                  <svg className="w-6 h-6 text-[#ffaa00]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>Pro or Premium required</p>
                    <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Upgrade your plan to publish products on the marketplace.</p>
                  </div>
                </div>
                <Button className="bg-[#00f0ff] text-black font-bold hover:bg-[#00f0ff]/80" render={<Link href="/pricing" />}>
                  Upgrade Plan
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Publish form */}
          <Card style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
            <CardHeader>
              <CardTitle className="text-base text-white font-display">Product Details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Title */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>
                    Title <span className="text-[#ff3366]">*</span>
                  </label>
                  <Input
                    value={form.title}
                    onChange={(e) => field("title", e.target.value)}
                    placeholder="e.g. Smart Money Order Block Scanner"
                    maxLength={100}
                    disabled={!canPublish}
                    required
                  />
                  <div className="text-right text-[10px]" style={{ color: "var(--u2-text-muted)" }}>{form.title.length}/100</div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>
                    Description <span className="text-[#ff3366]">*</span>
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) => field("description", e.target.value)}
                    placeholder="Describe what your product does, how to use it, and what makes it unique..."
                    rows={5}
                    maxLength={2000}
                    disabled={!canPublish}
                    className="w-full rounded-lg border px-3 py-2 text-sm resize-none outline-none transition-colors focus:border-[#00f0ff]/50 disabled:opacity-50"
                    style={{
                      borderColor: "var(--u2-border-subtle)",
                      background: "var(--u2-surface-overlay)",
                      color: "var(--u2-text-primary)",
                    }}
                    required
                  />
                  <div className="text-right text-[10px]" style={{ color: "var(--u2-text-muted)" }}>{form.description.length}/2000</div>
                </div>

                {/* Category */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => field("category", e.target.value)}
                    disabled={!canPublish}
                    className="h-8 w-full rounded-lg border px-2 text-sm outline-none transition-colors focus:border-[#00f0ff]/50 disabled:opacity-50"
                    style={{
                      borderColor: "var(--u2-border-subtle)",
                      background: "var(--u2-surface-overlay)",
                      color: "var(--u2-text-primary)",
                    }}
                  >
                    <option value="indicator">Indicator</option>
                    <option value="bot">Algo Bot</option>
                    <option value="strategy">Strategy</option>
                  </select>
                </div>

                {/* Price */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>
                    Price (USD) — 0 for free
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => field("price", e.target.value)}
                    placeholder="0.00"
                    disabled={!canPublish}
                  />
                  {parseFloat(form.price) > 0 && parseFloat(form.price) < 1 && (
                    <p className="text-xs text-[#ff3366]">Minimum paid price is $1.00</p>
                  )}
                </div>

                {/* Tags */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" style={{ color: "var(--u2-text-muted)" }}>
                    Tags (comma-separated, optional)
                  </label>
                  <Input
                    value={form.tags}
                    onChange={(e) => field("tags", e.target.value)}
                    placeholder="e.g. SMC, order blocks, scalping"
                    disabled={!canPublish}
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={!canPublish || submitting}
                    className="w-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black font-bold hover:opacity-90"
                  >
                    {submitting ? "Submitting..." : "Submit for Review"}
                  </Button>
                  <p className="text-xs text-center mt-2" style={{ color: "var(--u2-text-muted)" }}>
                    Submissions are reviewed by the u2Algo team before going live.
                  </p>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>

      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg border px-5 py-3 text-sm shadow-xl ${toast.type === "success" ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10" : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10"}`}>
          {toast.text}
        </div>
      )}

      <Footer />
    </div>
  );
}
