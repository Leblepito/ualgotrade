import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-3xl flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <div className="text-6xl font-bold font-mono-nums tracking-tight text-white">404</div>
      <h1 className="mt-3 text-xl font-semibold font-display text-slate-200 sm:text-2xl">Page not found</h1>
      <p className="mt-2 text-sm text-slate-400">
        The page you&apos;re looking for doesn&apos;t exist or may have been moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/indicators"
          className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.04]"
        >
          Go to Indicators
        </Link>
        <Link
          href="/"
          className="rounded-lg border border-[#00f0ff]/30 bg-[#00f0ff]/10 px-4 py-2 text-sm font-semibold text-[#00f0ff] hover:bg-[#00f0ff]/20"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
