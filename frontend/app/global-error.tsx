/* eslint-disable @next/next/no-html-link-for-pages */
"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ background: "#000", color: "#f8fafc", margin: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", padding: "2rem", textAlign: "center" }}>
          <div style={{ fontSize: "3.5rem", marginBottom: "1.5rem" }}>&#x26A0;&#xFE0F;</div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.75rem" }}>
            Application Error
          </h2>
          <p style={{ fontSize: "0.875rem", color: "#64748b", maxWidth: "28rem", marginBottom: "1.5rem" }}>
            A critical error occurred. Please refresh the page or return to the homepage.
          </p>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button
              onClick={reset}
              style={{ padding: "0.625rem 1.5rem", borderRadius: "0.5rem", fontSize: "0.875rem", fontWeight: 700, background: "#00f0ff", color: "#000", border: "none", cursor: "pointer" }}
            >
              Try Again
            </button><a
              href="/"
              style={{ padding: "0.625rem 1.5rem", borderRadius: "0.5rem", fontSize: "0.875rem", fontWeight: 500, background: "rgba(30, 41, 59, 0.4)", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.05)", textDecoration: "none" }}
            >
              Go Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
