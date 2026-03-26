"use client";

import {
  Backpack,
  Coins,
  Map,
  Shield,
  Zap,
  type LucideIcon,
} from "lucide-react";

interface GameHUDProps {
  roosterName: string;
  breed: string;
  level: number;
  xp?: number;
  xpToNextLevel?: number;
  gold?: number;
  onOpenPanel?: (panel: "inventory" | "skills" | "equipment" | "map") => void;
}

function HUDButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex h-10 w-10 flex-col items-center justify-center rounded-lg border border-white/10 bg-black/60 backdrop-blur-sm transition-colors hover:border-[#00f0ff]/30"
    >
      <Icon className="h-4 w-4 text-slate-400 transition-colors group-hover:text-white" />
      <span className="mt-0.5 text-[8px] leading-none text-slate-400 transition-colors group-hover:text-white">
        {label}
      </span>
    </button>
  );
}

export function GameHUD({
  roosterName,
  breed,
  level,
  xp = 0,
  xpToNextLevel = 100,
  gold = 0,
  onOpenPanel,
}: GameHUDProps) {
  const xpPercent = xpToNextLevel > 0 ? Math.min((xp / xpToNextLevel) * 100, 100) : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* Top-left: Character info */}
      <div className="pointer-events-auto absolute left-4 top-4 rounded-xl border border-white/10 bg-black/60 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#00f0ff] to-[#0080ff] text-lg">
            🐓
          </div>
          <div>
            <p className="font-display text-sm font-bold text-white">
              {roosterName}
            </p>
            <p className="text-xs text-slate-400">
              {breed} &bull; Lv.{level}
            </p>
            {/* XP bar */}
            <div className="mt-1.5">
              <div className="h-1 w-32 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] transition-all duration-300"
                  style={{ width: `${xpPercent}%` }}
                />
              </div>
              <div className="mt-0.5 flex items-center justify-between">
                <span className="text-[9px] text-slate-500">Level {level}</span>
                <span className="text-[9px] tabular-nums text-slate-500">
                  {xp}/{xpToNextLevel} XP
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top-right: Gold display */}
      <div className="pointer-events-auto absolute right-4 top-16 z-10 flex items-center gap-1.5 rounded-lg border border-[#FFD700]/20 bg-black/60 px-3 py-1.5 backdrop-blur-sm">
        <Coins className="h-4 w-4 text-[#FFD700]" />
        <span className="text-sm font-bold tabular-nums text-[#FFD700]">
          {gold.toLocaleString()}
        </span>
      </div>

      {/* Top-right: Controls hint */}
      <div className="pointer-events-auto absolute right-4 top-4 rounded-xl border border-white/10 bg-black/60 px-3 py-2 backdrop-blur-sm">
        <div className="space-y-1 text-[10px] text-slate-400">
          <p>
            <kbd className="rounded border border-white/20 px-1 text-white">WASD</kbd>{" "}
            Move
          </p>
          <p>
            <kbd className="rounded border border-white/20 px-1 text-white">Shift</kbd>{" "}
            Run
          </p>
          <p>
            <kbd className="rounded border border-white/20 px-1 text-white">Space</kbd>{" "}
            Jump
          </p>
          <p>
            <kbd className="rounded border border-white/20 px-1 text-white">Drag</kbd>{" "}
            Camera
          </p>
        </div>
      </div>

      {/* Bottom-left: Panel buttons */}
      <div className="pointer-events-auto absolute bottom-20 left-4 z-10 flex gap-2">
        <HUDButton icon={Backpack} label="Inv" onClick={() => onOpenPanel?.("inventory")} />
        <HUDButton icon={Zap} label="Skills" onClick={() => onOpenPanel?.("skills")} />
        <HUDButton icon={Shield} label="Equip" onClick={() => onOpenPanel?.("equipment")} />
        <HUDButton icon={Map} label="Map" onClick={() => onOpenPanel?.("map")} />
      </div>

      {/* Bottom-center: Game title */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
        <p className="text-xs tracking-widest text-white/30">
          ROOSTERVERSE — Land of Niwatori
        </p>
      </div>
    </div>
  );
}
