"use client";

interface GameHUDProps {
  roosterName: string;
  breed: string;
  level: number;
}

export function GameHUD({ roosterName, breed, level }: GameHUDProps) {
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
          </div>
        </div>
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

      {/* Bottom-center: Game title */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
        <p className="text-xs tracking-widest text-white/30">
          ROOSTERVERSE — Land of Niwatori
        </p>
      </div>
    </div>
  );
}
