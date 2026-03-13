"use client";

import { useEffect, useState } from "react";

type Props = {
  expiresAt: string;
  onExpired?: () => void;
};

export default function CountdownTimer({ expiresAt, onExpired }: Props) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining("Expired");
        onExpired?.();
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(h > 0 ? `${h}h ${m}m ${s}s` : m > 0 ? `${m}m ${s}s` : `${s}s`);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  const isExpired = remaining === "Expired";

  return (
    <span className={`tabular-nums text-sm font-mono ${isExpired ? "text-slate-500" : "text-cyan-300"}`}>
      {remaining}
    </span>
  );
}
