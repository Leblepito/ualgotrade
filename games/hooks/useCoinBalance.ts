"use client";

import { useCallback, useEffect, useState } from "react";
import { getWalletBalance } from "@/lib/api";
import type { WalletBalance } from "@/lib/types";

export function useCoinBalance() {
  const [data, setData] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const result = await getWalletBalance();
      setData(result);
    } catch {
      // Not authenticated or wallet not ready
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 30_000); // poll every 30s
    return () => clearInterval(interval);
  }, [refresh]);

  return { data, loading, refresh };
}
