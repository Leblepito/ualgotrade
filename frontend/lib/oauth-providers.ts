// Canonical OAuth provider metadata used by OAuthButtonRow.
// Source: docs/design-bundle/src/primitives.jsx :: OAUTH_PROVIDER_MAP

import type { IconName } from "@/components/ui/v2/Icon";

export type OAuthProvider = "google" | "github" | "passkey" | "apple" | "discord";

export interface OAuthProviderMeta {
  label: string;
  icon: IconName;
}

export const OAUTH_PROVIDER_MAP: Record<OAuthProvider, OAuthProviderMeta> = {
  google:  { label: "Google",  icon: "Globe" },
  github:  { label: "GitHub",  icon: "GitBranch" },
  passkey: { label: "Passkey", icon: "Fingerprint" },
  apple:   { label: "Apple",   icon: "Apple" },
  discord: { label: "Discord", icon: "MessageCircle" },
};
