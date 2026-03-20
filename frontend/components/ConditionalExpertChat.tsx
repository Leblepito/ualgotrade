"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

const ExpertChat = dynamic(
  () => import("@/components/ExpertChat").then((mod) => mod.ExpertChat),
  { ssr: false, loading: () => null }
);

/** Skip ExpertChat on auth, pricing, and legal pages */
const SKIP_PREFIXES = ["/auth", "/pricing", "/privacy-policy", "/terms-of-service"];

export function ConditionalExpertChat() {
  const pathname = usePathname();
  if (SKIP_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return <ExpertChat defaultAgeGroup="adults" />;
}
