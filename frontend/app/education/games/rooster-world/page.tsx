"use client";

import dynamic from "next/dynamic";
import { LoadingScreen } from "@/components/rooster-world/ui/LoadingScreen";

const RoosterWorldCanvas = dynamic(
  () =>
    import("@/components/rooster-world/RoosterWorldCanvas").then(
      (mod) => mod.RoosterWorldCanvas
    ),
  {
    ssr: false,
    loading: () => <LoadingScreen />,
  }
);

export default function RoosterWorldPage() {
  return <RoosterWorldCanvas breed="betong" roosterName="Niwatori" />;
}
