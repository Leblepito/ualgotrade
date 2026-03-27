"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Games Error Boundary]", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-black px-4">
      <div className="max-w-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/20 flex items-center justify-center text-2xl mx-auto">
          !
        </div>
        <h2 className="text-xl font-bold text-white">Something went wrong</h2>
        <p className="text-sm text-slate-400">
          {process.env.NODE_ENV === "development" && error.message
            ? error.message
            : "An unexpected error occurred. Please try again."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:from-cyan-400 hover:to-blue-500 transition-colors"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
