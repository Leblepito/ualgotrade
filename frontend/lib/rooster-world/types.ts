export type Breed = "shamo" | "silkie" | "ogye" | "betong";

export type AnimationState = "idle" | "walk" | "run" | "peck" | "jump";

export interface RoosterAppearance {
  bodyColor: string;
  combColor: string;
  tailColor: string;
  beakColor: string;
  legColor: string;
}

export interface RoosterStats {
  strength: number;
  agility: number;
  charm: number;
  wisdom: number;
}

export interface RoosterNeeds {
  hunger: number;
  cleanliness: number;
  energy: number;
  happiness: number;
}

export interface RoosterCharacter {
  id: string;
  name: string;
  breed: Breed;
  level: number;
  xp: number;
  stats: RoosterStats;
  needs: RoosterNeeds;
  appearance: RoosterAppearance;
  position: [number, number, number];
  rotation: number;
  zone: string;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  breed: Breed;
  appearance: RoosterAppearance;
  equippedItems: string[];
  pos: [number, number, number];
  rot: number;
  anim: AnimationState;
  level: number;
  zone: string;
}

export const BREED_INFO: Record<
  Breed,
  {
    name: string;
    origin: string;
    statBonus: Partial<RoosterStats>;
    defaultAppearance: RoosterAppearance;
    description: string;
  }
> = {
  shamo: {
    name: "Shamo",
    origin: "Japan",
    statBonus: { strength: 3 },
    defaultAppearance: {
      bodyColor: "#8B4513",
      combColor: "#DC143C",
      tailColor: "#1a0a00",
      beakColor: "#DAA520",
      legColor: "#FFD700",
    },
    description: "Ancient warrior breed, masters of discipline",
  },
  silkie: {
    name: "Silkie",
    origin: "China",
    statBonus: { charm: 3 },
    defaultAppearance: {
      bodyColor: "#FFFAF0",
      combColor: "#4A0080",
      tailColor: "#F5F5DC",
      beakColor: "#2F4F4F",
      legColor: "#2F4F4F",
    },
    description: "Cloud roosters, beloved by emperors",
  },
  ogye: {
    name: "Ogye",
    origin: "Korea",
    statBonus: { wisdom: 3 },
    defaultAppearance: {
      bodyColor: "#1a1a2e",
      combColor: "#2d1b4e",
      tailColor: "#0d0d1a",
      beakColor: "#1a1a1a",
      legColor: "#1a1a1a",
    },
    description: "Mystical breed, said to see the unseen",
  },
  betong: {
    name: "Betong",
    origin: "Thailand",
    statBonus: { strength: 1, agility: 1, charm: 1, wisdom: 1 },
    defaultAppearance: {
      bodyColor: "#d4a574",
      combColor: "#ff3333",
      tailColor: "#2a1a0a",
      beakColor: "#DAA520",
      legColor: "#FFD700",
    },
    description: "The diplomat, jack of all trades",
  },
};
