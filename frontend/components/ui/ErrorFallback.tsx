"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { tw } from "@/lib/design-tokens";
import { useI18n } from "@/lib/i18n/useI18n";

interface ErrorFallbackProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorFallback({ message, onRetry, className }: ErrorFallbackProps) {
  const { t } = useI18n();
  return (
    <div className={cn(
      "bg-white/[0.03] border border-red-500/20 rounded-xl p-8 text-center flex flex-col items-center justify-center space-y-4",
      className
    )}>
      <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center">
        <AlertCircle className="w-6 h-6 text-red-400" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">{t("error_occurred")}</h3>
        <p className="text-sm text-slate-400 max-w-sm mx-auto">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className={cn(tw.ghostBtn, "px-4 py-2 text-xs font-bold flex items-center gap-2 transition-transform hover:scale-105 active:scale-95")}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t("retry")}
        </button>
      )}
    </div>
  );
}
