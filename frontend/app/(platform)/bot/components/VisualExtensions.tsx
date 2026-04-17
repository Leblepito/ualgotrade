"use client";

import React from "react";

/**
 * ConfluenceMeter - Displays setup strength (0-100) in a sleek radial gauge.
 */
export function ConfluenceMeter({ score, size = 40 }: { score: number; size?: number }) {
  const radius = size * 0.4;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  
  const color = score > 80 ? "#00ff88" : score > 60 ? "#00f0ff" : score > 40 ? "#ffaa00" : "#ff3366";

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke="currentColor"
          strokeWidth="3"
          fill="transparent"
          className="text-white/5"
        />
        {/* Progress circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke={color}
          strokeWidth="3"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-1000 ease-out"
          style={{ filter: `drop-shadow(0 0 4px ${color}44)` }}
        />
      </svg>
      <span className="absolute text-[10px] font-bold font-mono-nums" style={{ color }}>
        {Math.round(score)}
      </span>
    </div>
  );
}

/**
 * WaveTimeline - Visualizes the current Elliott Wave position.
 */
export function WaveTimeline({ currentWave, trend }: { currentWave: number; trend: string }) {
  const waves = [1, 2, 3, 4, 5];
  const isBullish = trend === "bullish";
  
  return (
    <div className="flex flex-col gap-2 p-3 bg-white/[0.02] border border-white/[0.05] rounded-xl">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">Wave Structure</span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${isBullish ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
          {trend.toUpperCase()}
        </span>
      </div>
      <div className="flex items-end justify-between h-12 px-2 relative">
        {/* Connection Line */}
        <div className="absolute top-1/2 left-4 right-4 h-[1px] bg-white/10 -translate-y-1/2 z-0" />
        
        {waves.map((w) => {
          const isActive = w === currentWave;
          const isPast = w < currentWave;
          
          return (
            <div key={w} className="flex flex-col items-center gap-1 z-10">
              <div 
                className={`w-6 flex items-end justify-center transition-all duration-500 ${isActive ? "h-10" : "h-6 opacity-40"}`}
              >
                <div 
                  className={`w-1 rounded-t-full ${
                    isActive ? (isBullish ? "bg-[#00ff88]" : "bg-[#ff3366]") : "bg-slate-600"
                  }`} 
                  style={{ 
                    height: `${w * 20}%`,
                    boxShadow: isActive ? `0 0 12px ${isBullish ? "#00ff88" : "#ff3366"}aa` : "none"
                  }}
                />
              </div>
              <span className={`text-[9px] font-bold font-mono-nums ${isActive ? "text-white" : "text-slate-600"}`}>
                W{w}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * GlassCard - A modern glassmorphism container.
 */
export function GlassCard({ children, className = "", glowColor = "cyan" }: { children: React.ReactNode; className?: string; glowColor?: "cyan" | "green" | "red" | "purple" }) {
  const glows = {
    cyan: "hover:border-[#00f0ff]/30 hover:shadow-[0_0_20px_rgba(0,240,255,0.05)]",
    green: "hover:border-[#00ff88]/30 hover:shadow-[0_0_20px_rgba(0,255,136,0.05)]",
    red: "hover:border-[#ff3366]/30 hover:shadow-[0_0_20px_rgba(255,51,102,0.05)]",
    purple: "hover:border-purple-500/30 hover:shadow-[0_0_20px_rgba(168,85,247,0.05)]",
  };

  return (
    <div className={`bg-[#0d1117]/80 backdrop-blur-md border border-white/[0.06] rounded-2xl transition-all duration-300 ${glows[glowColor]} ${className}`}>
      {children}
    </div>
  );
}
