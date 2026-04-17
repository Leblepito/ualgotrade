"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";

/**
 * Client-side auth guard for platform pages.
 * Redirects to /auth when the user is not authenticated.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isLoading, isError } = useUser();

  useEffect(() => {
    // No localStorage flag at all — definitely not signed in
    if (!getAccessToken()) {
      router.replace("/auth");
      return;
    }
    // SWR finished and got a 401 or similar — session expired
    if (!isLoading && isError && !user) {
      router.replace("/auth");
    }
  }, [isLoading, isError, user, router]);

  // Show nothing while checking auth (prevents flash of content)
  if (!getAccessToken() || (isLoading && !user)) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--u2-surface-base, #0a0a0f)" }}>
        <div className="w-6 h-6 border-2 border-[#00f0ff]/30 border-t-[#00f0ff] rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
