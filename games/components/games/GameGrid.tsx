"use client";

import GameCard, { type GameCardData } from "./GameCard";

type Props = {
  title: string;
  games: GameCardData[];
};

export default function GameGrid({ title, games }: Props) {
  if (games.length === 0) return null;

  return (
    <section>
      <h2 className="text-lg font-semibold text-white mb-3">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((g) => (
          <GameCard key={g.href || g.title} game={g} />
        ))}
      </div>
    </section>
  );
}
