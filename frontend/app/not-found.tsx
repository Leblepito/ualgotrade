import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center" style={{ background: "var(--u2-surface-base)" }}>
      <div className="text-8xl font-bold font-mono-nums mb-4" style={{ color: "var(--u2-text-muted)" }}>404</div>
      <h1 className="text-2xl font-bold font-display mb-3" style={{ color: "var(--u2-text-primary)" }}>
        Page Not Found
      </h1>
      <p className="text-sm mb-8 max-w-md" style={{ color: "var(--u2-text-muted)" }}>
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <div className="flex gap-3">
        <Link
          href="/"
          className="px-6 py-2.5 rounded-lg text-sm font-bold bg-[#00f0ff] text-black hover:bg-[#00d4e0] transition-colors"
        >
          Go Home
        </Link>
        <Link
          href="/indicators"
          className="px-6 py-2.5 rounded-lg text-sm font-medium transition-colors"
          style={{ background: "var(--u2-surface-overlay)", color: "var(--u2-text-primary)", border: "1px solid var(--u2-border-subtle)" }}
        >
          Open Charts
        </Link>
      </div>
    </div>
  );
}
