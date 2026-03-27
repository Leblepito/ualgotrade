"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { CharacterCreation } from "@/components/rooster-world/ui/CharacterCreation";

const RoosterWorldCanvas = dynamic(
  () =>
    import("@/components/rooster-world/RoosterWorldCanvas").then(
      (mod) => mod.RoosterWorldCanvas
    ),
  { ssr: false }
);

export default function RoosterWorldPage() {
  const [mounted, setMounted] = useState(false);
  const [hasCharacter, setHasCharacter] = useState(false);
  const [characterData, setCharacterData] = useState<{
    name: string;
    breedId: string;
    appearance: object;
  } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-gradient-to-b from-[#1a0a2e] to-[#0d1117]">
        <div className="relative mb-6 text-6xl">&#x1F413;</div>
        <h2 className="mb-2 font-display text-2xl font-bold text-white">
          RoosterVerse
        </h2>
        <p className="mb-6 text-sm text-slate-400">Land of Niwatori</p>
        <div className="h-1 w-48 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff]" />
        </div>
        <p className="mt-4 text-xs text-slate-500">Loading 3D world...</p>
      </div>
    );
  }

  if (!hasCharacter) {
    return (
      <CharacterCreation
        onComplete={(data) => {
          setCharacterData(data);
          setHasCharacter(true);
        }}
      />
    );
  }

  return (
    <RoosterWorldCanvas
      breed={characterData?.breedId as "shamo" | "silkie" | "ogye" | "betong" | "onagadori" | "malay" | "cochin" | "sumatra"}
      roosterName={characterData?.name || "Niwatori"}
    />
  );
}
