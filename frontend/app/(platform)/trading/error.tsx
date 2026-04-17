"use client";

export default function TradingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="rounded-xl bg-white/[0.03] border border-[#ff3366]/20 p-8 max-w-md text-center">
        <div className="w-12 h-12 rounded-full bg-[#ff3366]/10 flex items-center justify-center mx-auto mb-4">
          <span className="text-[#ff3366] text-xl">!</span>
        </div>
        <h2 className="text-lg font-bold text-white mb-2">Something went wrong</h2>
        <p className="text-sm text-slate-400 mb-4">
          {error.message || "An unexpected error occurred in the Trading Hub."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-sm font-bold text-black hover:opacity-90 transition-opacity"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
