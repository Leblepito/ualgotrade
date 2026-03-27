"use client";

import { useState, useEffect, useCallback } from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
interface RewardItem {
  name: string;
  rarity: string;
}

interface Rewards {
  xp: number;
  gold: number;
  u2coin: number;
  items?: RewardItem[];
}

interface QuestRewardProps {
  questTitle: string;
  rewards: Rewards;
  onClaim: () => void;
}

/* ------------------------------------------------------------------ */
/* Rarity colors                                                       */
/* ------------------------------------------------------------------ */
const RARITY_STYLES: Record<string, string> = {
  common: "border-slate-400/40 bg-slate-400/10 text-slate-300",
  uncommon: "border-green-400/40 bg-green-400/10 text-green-300",
  rare: "border-blue-400/40 bg-blue-400/10 text-blue-300",
  epic: "border-purple-400/40 bg-purple-400/10 text-purple-300",
  legendary: "border-[#FFD700]/40 bg-[#FFD700]/10 text-[#FFD700]",
};

/* ------------------------------------------------------------------ */
/* Particle burst                                                      */
/* ------------------------------------------------------------------ */
interface Particle {
  id: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  size: number;
  color: string;
  delay: number;
}

function ParticleBurst({ active }: { active: boolean }) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (!active) return;
    const colors = ["#FFD700", "#00f0ff", "#00ff88", "#FFA500", "#ff69b4"];
    const generated: Particle[] = [];
    for (let i = 0; i < 30; i++) {
      generated.push({
        id: i,
        x: 50 + (Math.random() - 0.5) * 10,
        y: 50 + (Math.random() - 0.5) * 10,
        angle: Math.random() * 360,
        speed: 40 + Math.random() * 80,
        size: 3 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: Math.random() * 200,
      });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setParticles(generated);
    const t = setTimeout(() => setParticles([]), 1500);
    return () => clearTimeout(t);
  }, [active]);

  if (particles.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {particles.map((p) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.speed;
        const ty = Math.sin(rad) * p.speed;
        return (
          <div
            key={p.id}
            className="absolute rounded-full"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animation: `particle-burst 1s ease-out ${p.delay}ms forwards`,
              // @ts-expect-error -- CSS custom properties
              "--tx": `${tx}px`,
              "--ty": `${ty}px`,
              opacity: 0,
            }}
          />
        );
      })}
      <style>{`
        @keyframes particle-burst {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(0.2); }
        }
      `}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reward Row (staggered animation)                                    */
/* ------------------------------------------------------------------ */
function RewardRow({
  icon,
  label,
  value,
  color,
  delay,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
  delay: number;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  return (
    <div
      className={`flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-4 py-3 transition-all duration-500 ${
        visible ? "scale-100 opacity-100" : "scale-75 opacity-0"
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <span className="text-xs text-slate-400">{label}</span>
      </div>
      <span className="text-lg font-bold tabular-nums" style={{ color }}>
        +{value.toLocaleString()}
      </span>
    </div>
  );
}

function ItemRewardCard({
  item,
  delay,
}: {
  item: RewardItem;
  delay: number;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  const rarityClass = RARITY_STYLES[item.rarity] ?? RARITY_STYLES.common;

  return (
    <div
      className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition-all duration-500 ${rarityClass} ${
        visible ? "scale-100 opacity-100" : "scale-75 opacity-0"
      }`}
    >
      <span className="text-sm">{"\u{1F381}"}</span>
      <div>
        <p className="text-xs font-semibold">{item.name}</p>
        <p className="text-[9px] uppercase opacity-70">{item.rarity}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Component                                                      */
/* ------------------------------------------------------------------ */
export function QuestReward({ questTitle, rewards, onClaim }: QuestRewardProps) {
  const [headingReady, setHeadingReady] = useState(false);
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setHeadingReady(true), 100);
    return () => clearTimeout(t);
  }, []);

  const handleClaim = useCallback(() => {
    setClaimed(true);
    /* Small delay so particles play before callback */
    setTimeout(() => onClaim(), 600);
  }, [onClaim]);

  /* Stagger timing */
  const baseDelay = 400;
  let delayCounter = 0;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Card */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[#FFD700]/30 bg-gradient-to-b from-black/95 to-slate-950/95 shadow-[0_0_60px_rgba(255,215,0,0.15)]">
        {/* Particle burst on claim */}
        <ParticleBurst active={claimed} />

        {/* Golden glow top accent */}
        <div className="absolute -top-20 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-[#FFD700]/10 blur-3xl" />

        <div className="relative px-6 py-8">
          {/* Heading */}
          <div
            className={`text-center transition-all duration-700 ${
              headingReady ? "scale-100 opacity-100" : "scale-[1.1] opacity-0"
            }`}
          >
            <h2 className="font-display text-2xl font-bold text-[#FFD700]">Quest Complete!</h2>
            <p className="mt-1 text-sm text-slate-400">{questTitle}</p>
          </div>

          {/* Divider */}
          <div className="my-5 h-px bg-gradient-to-r from-transparent via-[#FFD700]/30 to-transparent" />

          {/* Rewards */}
          <div className="space-y-2.5">
            <RewardRow
              icon={"\u26A1"}
              label="Experience"
              value={rewards.xp}
              color="#00f0ff"
              delay={baseDelay + (delayCounter++) * 300}
            />
            <RewardRow
              icon={"\u{1FA99}"}
              label="Gold"
              value={rewards.gold}
              color="#FFD700"
              delay={baseDelay + (delayCounter++) * 300}
            />
            <RewardRow
              icon={"\u{1F48E}"}
              label="u2coin"
              value={rewards.u2coin}
              color="#a855f7"
              delay={baseDelay + (delayCounter++) * 300}
            />
            {rewards.items && rewards.items.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Items</p>
                {rewards.items.map((item, i) => (
                  <ItemRewardCard
                    key={i}
                    item={item}
                    delay={baseDelay + (delayCounter++) * 300}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Claim button */}
          <div className="mt-6">
            <button
              onClick={handleClaim}
              disabled={claimed}
              className={`w-full rounded-xl py-3 text-sm font-bold transition-all ${
                claimed
                  ? "bg-[#00ff88]/20 text-[#00ff88]"
                  : "bg-gradient-to-r from-[#FFD700] to-[#FFA500] text-black hover:from-[#FFE44D] hover:to-[#FFB833] active:scale-[0.98]"
              }`}
            >
              {claimed ? "Claimed!" : "Claim Rewards"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
