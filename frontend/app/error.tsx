"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center" style={{ background: "var(--u2-surface-base)" }}>
      <div className="text-6xl mb-6">&#x26A0;&#xFE0F;</div>
      <h1 className="text-2xl font-bold font-display mb-3" style={{ color: "var(--u2-text-primary)" }}>
        Something went wrong
      </h1>
      <p className="text-sm mb-6 max-w-md" style={{ color: "var(--u2-text-muted)" }}>
        An unexpected error occurred. Please try again or return to the homepage.
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="px-6 py-2.5 rounded-lg text-sm font-bold bg-[#00f0ff] text-black hover:bg-[#00d4e0] transition-colors"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="px-6 py-2.5 rounded-lg text-sm font-medium transition-colors"
          style={{ background: "var(--u2-surface-overlay)", color: "var(--u2-text-primary)", border: "1px solid var(--u2-border-subtle)" }}
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
