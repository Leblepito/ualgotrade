import { type ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  padding?: "sm" | "md" | "lg";
  as?: "div" | "section" | "article";
}

const paddingMap = {
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
} as const;

/**
 * GlassCard — reusable glassmorphism card wrapper.
 * Matches u2Algo design system: bg-white/[0.03], border-white/[0.06], rounded-xl.
 */
export function GlassCard({
  children,
  className = "",
  hover = true,
  padding = "md",
  as: Tag = "div",
}: GlassCardProps) {
  return (
    <Tag
      className={`
        bg-white/[0.03] border border-white/[0.06] rounded-xl
        backdrop-blur-sm
        ${paddingMap[padding]}
        ${hover ? "hover:bg-white/[0.05] hover:border-white/[0.12] transition-all duration-300" : ""}
        ${className}
      `}
    >
      {children}
    </Tag>
  );
}
