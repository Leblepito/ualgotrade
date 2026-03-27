"use client";

import Link from "next/link";

type Props = {
  gameName: string;
};

export default function WebGLFallback({ gameName }: Props) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] glass-panel rounded-2xl p-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-white mb-2">WebGL Not Supported</h2>
      <p className="text-sm text-slate-300 max-w-md mb-4">
        {gameName} requires WebGL to render 3D graphics. Your browser or device does not support WebGL.
      </p>
      <div className="space-y-2 text-sm text-slate-400">
        <p>Try the following:</p>
        <ul className="list-disc text-left inline-block">
          <li>Update your browser to the latest version</li>
          <li>Enable hardware acceleration in browser settings</li>
          <li>Try a different browser (Chrome, Firefox, Edge)</li>
        </ul>
      </div>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
      >
        &larr; Back to Games
      </Link>
    </div>
  );
}
