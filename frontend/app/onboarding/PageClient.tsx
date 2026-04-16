"use client";

import { Navbar } from "@/components/layout/Navbar";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export function PageClient() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#050510" }}>
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <OnboardingWizard />
      </main>
    </div>
  );
}
