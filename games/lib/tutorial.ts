/**
 * Tutorial state — tracks whether onboarding wizard has been completed.
 * Separated from page.tsx to avoid Next.js App Router export restrictions.
 */

const TUTORIAL_KEY = "u2algo_tutorial_completed";

export function isTutorialCompleted(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(TUTORIAL_KEY) === "true";
}

export function completeTutorial(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TUTORIAL_KEY, "true");
}
