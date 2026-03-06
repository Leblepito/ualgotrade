"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to error reporting service in production
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h2 className="text-2xl font-bold text-red-500">Something went wrong</h2>
      <p className="max-w-md text-gray-400">
        An unexpected error occurred. Please try again or contact support if the
        issue persists.
      </p>
      <button
        onClick={reset}
        className="rounded-lg bg-blue-600 px-6 py-2 text-white transition hover:bg-blue-700"
      >
        Try again
      </button>
    </div>
  );
}
