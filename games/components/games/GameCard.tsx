"use client";

import Link from "next/link";

export type GameCardData = {
  href: string;
  title: string;
  description: string;
  icon: string; // emoji or 2-char text
  iconGradient?: string; // tailwind gradient classes
  badges: Array<{ label: string; color: string }>;
  disabled?: boolean;
  disabledLabel?: string;
};

type Props = { game: GameCardData };

export default function GameCard({ game }: Props) {
  const content = (
    <article className={`glass-card rounded-2xl p-4 sm:p-5 h-full ${game.disabled ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-2 mb-2">
        {game.iconGradient ? (
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${game.iconGradient} flex items-center justify-center text-[10px] font-bold text-white`}>
            {game.icon}
          </div>
        ) : (
          <span className="text-2xl">{game.icon}</span>
        )}
        <h2 className="text-lg font-semibold text-white">{game.title}</h2>
      </div>
      <p className="text-sm text-slate-300 mb-3">{game.description}</p>
      <div className="flex items-center gap-2 flex-wrap">
        {game.badges.map((b) => (
          <span key={b.label} className={`text-xs px-2 py-1 rounded-lg font-semibold ${b.color}`}>
            {b.label}
          </span>
        ))}
        {game.disabled && game.disabledLabel && (
          <span className="text-xs px-2 py-1 rounded-lg bg-slate-500/20 text-slate-400 font-semibold">
            {game.disabledLabel}
          </span>
        )}
      </div>
    </article>
  );

  if (game.disabled) return content;

  return <Link href={game.href} className="block">{content}</Link>;
}
