"use client";

import { OAUTH_PROVIDER_MAP, type OAuthProvider } from "@/lib/oauth-providers";
import { Icon, type IconName } from "./Icon";

export interface OAuthButtonRowProps {
  providers?: OAuthProvider[];
  onProvider?: (provider: OAuthProvider) => void;
}

export function OAuthButtonRow({
  providers = ["google", "github", "passkey"],
  onProvider,
}: OAuthButtonRowProps) {
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: `repeat(${providers.length}, 1fr)`,
      gap: 8,
    }}>
      {providers.map((p) => {
        const meta = OAUTH_PROVIDER_MAP[p] || { label: p, icon: "LogIn" as IconName };
        return (
          <button
            type="button"
            key={p}
            onClick={() => onProvider?.(p)}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              padding: "11px 10px", borderRadius: 10,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "#f8fafc", fontSize: 13, fontWeight: 500,
              cursor: "pointer",
              fontFamily: "var(--u2-font-sans)",
              transition: "all 150ms",
            }}
          >
            <Icon name={meta.icon} size={15} />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
