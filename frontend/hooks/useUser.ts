"use client";

import useSWR from "swr";
import { fetcher, ApiError } from "@/lib/fetcher";
import { getAccessToken } from "@/lib/auth";
import type { MeResult } from "@/lib/auth";

/**
 * SWR hook for the current authenticated user.
 * Replaces the duplicated getMe() + useEffect pattern across pages.
 */
export function useUser() {
  const { data, error, isLoading, mutate } = useSWR<MeResult>(
    // Only fetch if we have a token
    getAccessToken() ? "/api/account/me" : null,
    fetcher,
    {
      revalidateOnFocus: false,
      errorRetryCount: 1,
      dedupingInterval: 5000,
    },
  );

  return {
    user: data,
    isLoading,
    isError: !!error,
    error: error as ApiError | undefined,
    mutate,
    isLoggedIn: !!data,
    planCode: data?.planCode || "free",
    isPro: data?.planCode === "pro" || data?.planCode === "premium",
    isPremium: data?.planCode === "premium",
    isAdmin: data?.roles?.includes("admin") ?? false,
  };
}
