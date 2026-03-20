"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

const OnboardingWizard = dynamic(
  () => import("@/components/OnboardingWizard").then((mod) => mod.OnboardingWizard),
  { ssr: false, loading: () => null }
);

/** Skip OnboardingWizard on admin, auth, pricing, and legal pages */
const SKIP_PREFIXES = ["/admin", "/auth", "/pricing", "/privacy-policy", "/terms-of-service"];

export function ConditionalOnboarding() {
  const pathname = usePathname();
  if (SKIP_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return <OnboardingWizard />;
}
