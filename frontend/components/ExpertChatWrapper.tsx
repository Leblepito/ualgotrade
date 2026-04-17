"use client";

import dynamic from "next/dynamic";

const ExpertChat = dynamic(
  () => import("@/components/ExpertChat").then((mod) => mod.ExpertChat),
  { ssr: false, loading: () => null }
);

export function ExpertChatWrapper() {
  return <ExpertChat defaultAgeGroup="adults" />;
}
