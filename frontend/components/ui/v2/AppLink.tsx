"use client";

import { useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";

export type AppLinkVariant = "default" | "accent" | "subtle";

export interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "ref"> {
  href?: string;
  variant?: AppLinkVariant;
  external?: boolean;
  children?: ReactNode;
}

export function AppLink({ children, href = "#", variant = "default", external = false, ...rest }: AppLinkProps) {
  const [hover, setHover] = useState(false);
  const styles =
    variant === "accent"
      ? { color: hover ? "#fff" : "#00f0ff", textShadow: hover ? "0 0 12px rgba(0,240,255,0.5)" : "none" }
      : variant === "subtle"
        ? { color: hover ? "#fff" : "#64748b" }
        : { color: hover ? "#00f0ff" : "#94a3b8" };

  return (
    <a
      href={href}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, transition: "color 150ms", textDecoration: "none", ...styles }}
      {...rest}
    >
      {children}
      {external && <Icon name="ArrowUpRight" size={12} />}
    </a>
  );
}
