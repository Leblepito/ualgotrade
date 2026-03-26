'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';

export default function EducationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error('[Education Error]', error);
  }, [error]);

  const isWebGL = error.message?.includes('WebGL') || error.message?.includes('THREE') || error.message?.includes('Canvas');
  const isNetwork = error.message?.includes('fetch') || error.message?.includes('network') || error.message?.includes('timeout');

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center" style={{ background: 'var(--u2-surface-base)' }}>
      <div className="text-5xl mb-4">
        {isWebGL ? '\u{1F3AE}' : isNetwork ? '\u{1F4E1}' : '\u{26A0}\u{FE0F}'}
      </div>
      <h2 className="text-xl font-bold font-display mb-3 text-white">
        {isWebGL ? 'Game Rendering Error' : isNetwork ? 'Connection Error' : 'Something went wrong'}
      </h2>
      <p className="text-sm mb-2 text-slate-400 max-w-md">
        {isWebGL
          ? 'The 3D engine failed to load. Your browser may not support WebGL, or GPU resources are exhausted.'
          : isNetwork
          ? 'Could not connect to the server. Please check your internet connection.'
          : 'An unexpected error occurred in the education section.'}
      </p>
      {process.env.NODE_ENV === 'development' && (
        <pre className="text-[10px] text-rose-400/60 mt-2 mb-4 max-w-lg overflow-auto text-left bg-white/[0.02] rounded-lg p-3 border border-white/[0.06]">
          {error.message}
        </pre>
      )}
      <div className="flex gap-3 mt-4">
        <button
          onClick={reset}
          className="px-5 py-2.5 rounded-xl text-sm font-bold bg-[#00f0ff] text-black hover:bg-[#00d4e0] transition-colors"
        >
          Try Again
        </button>
        <Link
          href="/education/games"
          className="px-5 py-2.5 rounded-xl text-sm font-medium border border-white/[0.06] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06] transition-colors"
        >
          Back to Games
        </Link>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-xl text-sm font-medium border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] transition-colors"
        >
          Go Home
        </Link>
      </div>
      {isWebGL && (
        <p className="text-[11px] text-slate-600 mt-6 max-w-sm">
          Tip: Try closing other browser tabs, updating your graphics drivers, or using Chrome/Edge for best WebGL support.
        </p>
      )}
    </div>
  );
}
