"use client";
import { Suspense } from "react";
import { Minimize2, X } from "lucide-react";

interface Props {
  title: string;
  children: React.ReactNode;
  onRemove?: () => void;
  onMinimize?: () => void;
  minimized?: boolean;
}

export default function WidgetWrapper({ title, children, onRemove, onMinimize, minimized }: Props) {
  return (
    <div className="h-full flex flex-col overflow-hidden bg-white/[0.03] border border-white/[0.06] rounded-xl hover:border-white/[0.12] transition-colors duration-150">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/[0.04] cursor-move drag-handle select-none">
        <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">{title}</h3>
        <div className="flex gap-0.5">
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-600 hover:text-slate-300 hover:bg-white/[0.05] transition-colors duration-150"
            >
              <Minimize2 className="h-3 w-3" />
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-600 hover:text-[#ff3366] hover:bg-[#ff3366]/10 transition-colors duration-150"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      {/* Content */}
      {!minimized && (
        <div className="flex-1 overflow-auto p-3 pt-2">
          <Suspense
            fallback={
              <div className="h-full w-full animate-pulse space-y-2">
                <div className="h-3 w-20 rounded bg-white/[0.04]" />
                <div className="h-6 w-32 rounded bg-white/[0.04]" />
                <div className="h-3 w-28 rounded bg-white/[0.04]" />
              </div>
            }
          >
            {children}
          </Suspense>
        </div>
      )}
    </div>
  );
}
