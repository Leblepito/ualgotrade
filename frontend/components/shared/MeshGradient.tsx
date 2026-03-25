"use client";

export function MeshGradient({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse at 20% 50%, var(--u2-hero-glow) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 20%, rgba(99, 102, 241, 0.1) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 80%, rgba(139, 92, 246, 0.08) 0%, transparent 50%),
            linear-gradient(180deg, var(--u2-hero-gradient-start), var(--u2-hero-gradient-mid), var(--u2-hero-gradient-end))
          `,
        }}
      />
    </div>
  );
}
