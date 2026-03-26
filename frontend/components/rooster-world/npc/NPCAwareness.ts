// ============================================================
// NPCAwareness — NPC awareness and reaction system
// Handles proximity detection, arena reactions, relation
// level changes, and quest hints.
// ============================================================

import { getNPCById } from "@/lib/rooster-world/npcs";

// -------------------------------------------------------
// Types
// -------------------------------------------------------

export interface NPCReaction {
  dialog: string;
  emote?: "happy" | "angry" | "surprised" | "sad" | "neutral";
}

export interface ProximityResult {
  shouldFace: boolean;
  showPrompt: boolean;
}

// -------------------------------------------------------
// Player Proximity
// -------------------------------------------------------

const FACE_DISTANCE = 5;
const INTERACT_DISTANCE = 3;

export function onPlayerApproach(npcId: string, distance: number): ProximityResult {
  const npc = getNPCById(npcId);
  if (!npc) return { shouldFace: false, showPrompt: false };

  return {
    shouldFace: distance < FACE_DISTANCE,
    showPrompt: distance < INTERACT_DISTANCE,
  };
}

// -------------------------------------------------------
// Arena Reactions
// -------------------------------------------------------

const ARENA_WIN_REACTIONS: Record<string, NPCReaction> = {
  arena_suriya: { dialog: "INCREDIBLE! The crowd ROARS for you! Come back for more!", emote: "happy" },
  sensei_tanaka: { dialog: "Victory earned through discipline. You honor the dojo.", emote: "happy" },
  master_kang: { dialog: "Hmph. Not bad. Your spurs held up well.", emote: "neutral" },
  nurse_hana: { dialog: "Congratulations! But please, let me check your rooster for injuries.", emote: "happy" },
  madame_mei: { dialog: "A winner! Come celebrate — I'll give you a small discount. SMALL.", emote: "happy" },
  farmer_park: { dialog: "You won?! Haha! Come eat — champions deserve the best rice!", emote: "happy" },
  sage_ryuu: { dialog: "The shadows whisper of your victory. Interesting...", emote: "surprised" },
};

const ARENA_LOSS_REACTIONS: Record<string, NPCReaction> = {
  arena_suriya: { dialog: "Don't worry, every warrior falls. Train harder and come back STRONGER!", emote: "neutral" },
  sensei_tanaka: { dialog: "Defeat is a teacher, not a judge. Reflect and return.", emote: "neutral" },
  master_kang: { dialog: "Your spurs need work. Come to the forge when you're ready.", emote: "neutral" },
  nurse_hana: { dialog: "Oh dear... let me heal your rooster. Rest is the best medicine.", emote: "sad" },
  madame_mei: { dialog: "Aiyah, lost again? Well, buy something nice — retail therapy works!", emote: "neutral" },
  farmer_park: { dialog: "Losing is just fertilizer for future wins! Come eat, you'll feel better.", emote: "neutral" },
  sage_ryuu: { dialog: "Failure reveals truth. Now you know what you lack.", emote: "neutral" },
};

export function getArenaReaction(npcId: string, won: boolean): NPCReaction {
  const reactions = won ? ARENA_WIN_REACTIONS : ARENA_LOSS_REACTIONS;
  const reaction = reactions[npcId];
  if (reaction) return reaction;

  return won
    ? { dialog: "Congratulations! I heard about your victory!", emote: "happy" }
    : { dialog: "Don't worry, every warrior falls. Train harder.", emote: "neutral" };
}

// -------------------------------------------------------
// Relation Level Changes
// -------------------------------------------------------

const RELATION_DIALOGS: Record<string, string[]> = {
  sensei_tanaka: [
    "I see potential in you. Here, take this training scroll.",
    "You are now part of the dojo family. I entrust you with my secret technique.",
  ],
  madame_mei: [
    "Hmph, you're alright I suppose. Here — a little gift. Don't tell anyone.",
    "You remind me of my best customer from years ago. Take this jade — it's special.",
  ],
  master_kang: [
    "...You earned this. A tempered blade for a tempered soul.",
    "I don't say this often. You've earned the right to my finest work.",
  ],
  nurse_hana: [
    "I'm so glad we've become friends. Please, take this tonic — it's my best.",
    "You are like family now. This celestial lotus potion... I saved it for someone special.",
  ],
  farmer_park: [
    "Haha! You're practically family now! Take some extra grain, on the house!",
    "My family recipe scroll — passed down five generations. You've earned it.",
  ],
  sage_ryuu: [
    "Few earn my respect. You have. Take this shadow scroll.",
    "The dragon within the temple stirs for you. Here — the warden's insignia.",
  ],
  arena_suriya: [
    "A true contender! Take this champion banner and fly it proudly!",
    "You've proven yourself worthy. Here — the underground arena pass. Don't lose it.",
  ],
};

export function getRelationReaction(npcId: string, oldLevel: number, newLevel: number): NPCReaction {
  if (newLevel <= oldLevel) {
    return { dialog: "...", emote: "neutral" };
  }

  const dialogs = RELATION_DIALOGS[npcId];
  if (!dialogs) {
    return { dialog: "I feel we've grown closer... Here, take this.", emote: "happy" };
  }

  const index = Math.min(newLevel - 1, dialogs.length - 1);
  return {
    dialog: dialogs[index] ?? "I feel we've grown closer... Here, take this.",
    emote: "happy",
  };
}

// -------------------------------------------------------
// Quest Hints
// -------------------------------------------------------

const QUEST_HINTS: Record<string, Record<string, (progress: number) => string>> = {
  sensei_tanaka: {
    first_battle: (p) =>
      p === 0
        ? "You must face your first battle. Head to the Phoenix Arena when you are ready."
        : "Your first battle awaits — almost there.",
    reach_level_5: (p) =>
      `Keep training! You are level ${p}. Reach level 5 to prove your worth.`,
  },
  farmer_park: {
    explore_3_zones: (p) =>
      `You still need to visit ${3 - p} more zone${3 - p === 1 ? "" : "s"} for your quest.`,
    daily_care: () =>
      "Have you fed your rooster today? A well-fed rooster is a strong rooster!",
  },
  arena_suriya: {
    win_streak_3: (p) =>
      p === 0
        ? "Three wins in a row — that's the challenge. Think you can do it?"
        : `${3 - p} more consecutive win${3 - p === 1 ? "" : "s"} to go! Don't break the streak!`,
    first_battle: () =>
      "Looking for your first fight? Step into the arena and show me what you've got!",
  },
  nurse_hana: {
    daily_care: () =>
      "Remember to rest and heal your rooster. A healthy spirit fights best.",
  },
  sage_ryuu: {
    reach_level_5: (p) =>
      `Level ${p}... The shadows demand level 5 before they reveal their secrets.`,
  },
};

export function getQuestHint(npcId: string, questId: string, progress: number): string | null {
  const npcHints = QUEST_HINTS[npcId];
  if (!npcHints) return null;

  const hintFn = npcHints[questId];
  if (!hintFn) return null;

  return hintFn(progress);
}
