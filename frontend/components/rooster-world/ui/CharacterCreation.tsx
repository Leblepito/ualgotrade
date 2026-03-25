"use client";

import { useState } from "react";
import { BREED_INFO, type Breed } from "@/lib/rooster-world/types";

interface CharacterCreationProps {
  onComplete: (data: { name: string; breed: Breed; gender: "male" | "female" }) => void;
}

const BREEDS = Object.entries(BREED_INFO) as [Breed, (typeof BREED_INFO)[Breed]][];

export function CharacterCreation({ onComplete }: CharacterCreationProps) {
  const [name, setName] = useState("");
  const [breed, setBreed] = useState<Breed>("betong");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [step, setStep] = useState<"name" | "breed" | "confirm">("name");

  const info = BREED_INFO[breed];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#0a0a1a] via-[#1a0a2e] to-[#0d1117]">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-xl">
        <h1 className="mb-2 text-center font-display text-3xl font-bold text-white">
          RoosterVerse
        </h1>
        <p className="mb-8 text-center text-sm text-slate-400">Land of Niwatori</p>

        {step === "name" && (
          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Name your rooster
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 20))}
                placeholder="Enter a name..."
                className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-white placeholder:text-slate-500 focus:border-[#00f0ff]/50 focus:outline-none"
                autoFocus
              />
            </div>
            <div className="flex gap-4">
              {(["male", "female"] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGender(g)}
                  className={`flex-1 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                    gender === g
                      ? "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06]"
                  }`}
                >
                  {g === "male" ? "🐓 Male" : "🐔 Female"}
                </button>
              ))}
            </div>
            <button
              onClick={() => name.trim() && setStep("breed")}
              disabled={!name.trim()}
              className="w-full rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] py-3 font-semibold text-white disabled:opacity-30"
            >
              Choose Breed →
            </button>
          </div>
        )}

        {step === "breed" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {BREEDS.map(([key, b]) => (
                <button
                  key={key}
                  onClick={() => setBreed(key)}
                  className={`rounded-xl border p-3 text-left transition ${
                    breed === key
                      ? "border-[#00f0ff]/50 bg-[#00f0ff]/10"
                      : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="mb-1 text-sm font-bold text-white">{b.name}</div>
                  <div className="text-[10px] text-slate-400">{b.origin}</div>
                  <div className="mt-1 text-[10px] text-[#00f0ff]">{b.combatStyle}</div>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{info.name}</p>
              <p className="mt-1 text-xs text-slate-400">{info.description}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {Object.entries(info.statBonus).map(([stat, val]) => (
                  <span key={stat} className="rounded bg-[#00f0ff]/10 px-2 py-0.5 text-[10px] text-[#00f0ff]">
                    +{val} {stat}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep("name")}
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] py-3 text-sm text-slate-400"
              >
                ← Back
              </button>
              <button
                onClick={() => setStep("confirm")}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] py-3 font-semibold text-white"
              >
                Confirm →
              </button>
            </div>
          </div>
        )}

        {step === "confirm" && (
          <div className="space-y-6 text-center">
            <div className="text-6xl">{gender === "male" ? "🐓" : "🐔"}</div>
            <div>
              <p className="text-xl font-bold text-white">{name}</p>
              <p className="text-sm text-slate-400">
                {info.name} • {info.origin} • {gender === "male" ? "Male" : "Female"}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setStep("breed")}
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] py-3 text-sm text-slate-400"
              >
                ← Change
              </button>
              <button
                onClick={() => onComplete({ name: name.trim(), breed, gender })}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#00ff88] to-[#00cc66] py-3 font-semibold text-white"
              >
                Enter World! 🌏
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
