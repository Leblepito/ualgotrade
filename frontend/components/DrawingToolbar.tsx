"use client";

import React, { useCallback } from "react";

export type DrawingTool = "cursor" | "horizontal_line" | "trend_line" | "rectangle" | "fibonacci";

interface DrawingToolbarProps {
    activeTool: DrawingTool;
    onToolChange: (tool: DrawingTool) => void;
    onClearAll: () => void;
    onUndo?: () => void;
    canUndo?: boolean;
    drawingCount: number;
}

const TOOLS: { id: DrawingTool; label: string; icon: React.ReactNode }[] = [
    {
        id: "cursor",
        label: "Seçim",
        icon: (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                <path d="M13 13l6 6" />
            </svg>
        ),
    },
    {
        id: "horizontal_line",
        label: "Yatay Çizgi",
        icon: (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="3" y1="12" x2="21" y2="12" />
            </svg>
        ),
    },
    {
        id: "trend_line",
        label: "Trend Çizgisi",
        icon: (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="4" y1="20" x2="20" y2="4" />
            </svg>
        ),
    },
    {
        id: "rectangle",
        label: "Dikdörtgen",
        icon: (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="4" y="6" width="16" height="12" rx="1" />
            </svg>
        ),
    },
    {
        id: "fibonacci",
        label: "Fibonacci",
        icon: (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
                <line x1="3" y1="14" x2="21" y2="14" />
                <line x1="3" y1="18" x2="21" y2="18" />
                <line x1="5" y1="4" x2="19" y2="20" strokeDasharray="4 2" />
            </svg>
        ),
    },
];

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({ activeTool, onToolChange, onClearAll, onUndo, canUndo, drawingCount }) => {
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        const ids = TOOLS.map((t) => t.id);
        const idx = ids.indexOf(activeTool);
        if (e.key === "ArrowRight") {
            e.preventDefault();
            onToolChange(ids[(idx + 1) % ids.length]);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            onToolChange(ids[(idx - 1 + ids.length) % ids.length]);
        }
    }, [activeTool, onToolChange]);

    return (
        <div className="overflow-x-auto scrollbar-hide">
            <div
                className="flex items-center gap-1 bg-white/[0.02] backdrop-blur-md border border-white/[0.06] rounded-lg p-0.5 sm:p-1 w-max sm:w-auto"
                role="toolbar"
                aria-label="Drawing tools"
                onKeyDown={handleKeyDown}
            >
                {TOOLS.map((tool) => (
                    <button
                        key={tool.id}
                        onClick={() => onToolChange(tool.id)}
                        title={tool.label}
                        aria-pressed={activeTool === tool.id}
                        className={`relative flex-shrink-0 p-1.5 sm:p-2 rounded-lg transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#00f0ff]/50 ${activeTool === tool.id
                                ? "bg-[#00f0ff]/20 text-[#00f0ff] shadow-lg shadow-[#00f0ff]/10"
                                : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                            }`}
                    >
                        {tool.icon}
                    </button>
                ))}

                {(drawingCount > 0 || canUndo) && (
                    <>
                        <div className="w-px h-5 bg-white/[0.06] mx-1 flex-shrink-0" />
                        {onUndo && canUndo && (
                            <button
                                onClick={onUndo}
                                title="Geri Al"
                                className="flex-shrink-0 p-1.5 sm:p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.04] transition-all duration-200"
                            >
                                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                    <path d="M3 7v6h6" />
                                    <path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13" />
                                </svg>
                            </button>
                        )}
                        {drawingCount > 0 && (
                            <>
                                <button
                                    onClick={onClearAll}
                                    title="Tumunu Sil"
                                    className="flex-shrink-0 p-1.5 sm:p-2 rounded-lg text-[#ff3366]/60 hover:text-[#ff3366] hover:bg-[#ff3366]/10 transition-all duration-200"
                                >
                                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                        <path d="M3 6h18" />
                                        <path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                                    </svg>
                                </button>
                                <span className="text-[10px] text-slate-400 font-mono px-1 flex-shrink-0">{drawingCount}</span>
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
