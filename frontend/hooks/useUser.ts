"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { fetcher, ApiError } from "@/lib/fetcher";
import { getAccessToken, setAccessToken } from "@/lib/auth";
import type { MeResult } from "@/lib/auth";

/**
 * SWR hook for the current authenticated user.
 * Replaces the duplicated getMe() + useEffect pattern across pages.
 */
export function useUser() {
  const { data, error, isLoading, mutate } = useSWR<MeResult>(
    getAccessToken() ? "/api/account/me" : null,
    fetcher,
    {
      revalidateOnFocus: false,
      errorRetryCount: 1,
      dedupingInterval: 5000,
    },
  );

  // Clear auth flag on 401 (cookie expired but localStorage flag lingered)
  useEffect(() => {
    if (error && (error as ApiError).status === 401) {
      setAccessToken(null);
    }
  }, [error]);

  // Cross-tab sync: re-validate when localStorage changes in another tab
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "fp_signed_in") {
        mutate();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [mutate]);

  // Plan hierarchy: free (0) → pro (1) → premium (2)
  // Free tier: limited trial (1 paper bot, 3 prompts, 10 backtests)
  const pc = data?.planCode || "free";
  const tierMap: Record<string, number> = { free: 0, pro: 1, premium: 2 };
  const tier = tierMap[pc] ?? 0;

  return {
    user: data,
    isLoading,
    isError: !!error,
    error: error as ApiError | undefined,
    mutate,
    isLoggedIn: !!data,
    planCode: pc,
    planTier: tier,
    isFree: tier === 0,
    hasPlan: tier >= 1,
    isPro: tier >= 1,
    isPremium: tier >= 2,
    canUseLiveBot: tier >= 1,
    canUseCopyTrading: tier >= 2,
    canSellOnMarketplace: tier >= 1,
    canBuyOnMarketplace: tier >= 1,
    isAdmin: data?.roles?.includes("admin") ?? false,
  };
}
