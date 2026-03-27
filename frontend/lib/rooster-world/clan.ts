// ============================================================
// ROOSTER WORLD — CLAN SYSTEM
// Clan management, wars, rankings
// ============================================================

export interface ClanMember {
  id: string;
  name: string;
  rank: "leader" | "officer" | "member";
  level: number;
  arenaElo: number;
  isOnline: boolean;
  joinedAt: string;
}

export interface Clan {
  id: string;
  name: string;
  tag: string; // 2-4 characters
  leaderId: string;
  members: ClanMember[];
  maxMembers: number;
  level: number;
  xp: number;
  xpToNextLevel: number;
  territory?: string; // zone id
  motto: string;
  createdAt: string;
  wins: number;
  losses: number;
}

export interface ClanWar {
  id: string;
  clan1: { id: string; name: string; tag: string; fighters: ClanWarFighter[] };
  clan2: { id: string; name: string; tag: string; fighters: ClanWarFighter[] };
  matches: ClanWarMatch[];
  status: "preparing" | "in_progress" | "completed";
  winnerId?: string;
  startedAt: string;
  rewards: { xp: number; gold: number };
}

export interface ClanWarFighter {
  id: string;
  name: string;
  breed: string;
  level: number;
  arenaElo: number;
}

export interface ClanWarMatch {
  index: number;
  fighter1Id: string;
  fighter2Id: string;
  winnerId?: string;
  status: "pending" | "in_progress" | "completed";
}

export interface ClanApplication {
  playerId: string;
  playerName: string;
  playerLevel: number;
  message: string;
  appliedAt: string;
}

// ============================================================
// CLAN MANAGEMENT FUNCTIONS (client-side mock)
// ============================================================

// In-memory store for mock mode
const mockClans: Clan[] = generateMockClans();
let mockMyClan: Clan | null = null;
const mockWars: ClanWar[] = [];

function generateMockClans(): Clan[] {
  const clans: Clan[] = [
    {
      id: "clan-1",
      name: "Phoenix Order",
      tag: "PHNX",
      leaderId: "npc-1",
      members: [
        { id: "npc-1", name: "GoldenTail", rank: "leader", level: 45, arenaElo: 1850, isOnline: true, joinedAt: "2025-01-01" },
        { id: "npc-2", name: "FlameWing", rank: "officer", level: 38, arenaElo: 1720, isOnline: true, joinedAt: "2025-02-15" },
        { id: "npc-3", name: "EmberClaw", rank: "member", level: 30, arenaElo: 1550, isOnline: false, joinedAt: "2025-03-01" },
      ],
      maxMembers: 20,
      level: 5,
      xp: 4500,
      xpToNextLevel: 6000,
      motto: "Rise from the ashes, stronger than before",
      createdAt: "2025-01-01",
      wins: 12,
      losses: 3,
    },
    {
      id: "clan-2",
      name: "Shadow Talons",
      tag: "SHAD",
      leaderId: "npc-4",
      members: [
        { id: "npc-4", name: "DarkBlade", rank: "leader", level: 42, arenaElo: 1900, isOnline: false, joinedAt: "2025-01-10" },
        { id: "npc-5", name: "NightStrike", rank: "member", level: 35, arenaElo: 1600, isOnline: true, joinedAt: "2025-02-20" },
      ],
      maxMembers: 20,
      level: 4,
      xp: 3200,
      xpToNextLevel: 5000,
      motto: "Strike swiftly, vanish completely",
      createdAt: "2025-01-10",
      wins: 8,
      losses: 5,
    },
    {
      id: "clan-3",
      name: "Silk Guardians",
      tag: "SILK",
      leaderId: "npc-6",
      members: [
        { id: "npc-6", name: "CloudFeather", rank: "leader", level: 50, arenaElo: 2100, isOnline: true, joinedAt: "2024-12-01" },
        { id: "npc-7", name: "MistWeaver", rank: "officer", level: 40, arenaElo: 1800, isOnline: true, joinedAt: "2025-01-15" },
        { id: "npc-8", name: "JadeWind", rank: "member", level: 33, arenaElo: 1500, isOnline: false, joinedAt: "2025-02-01" },
        { id: "npc-9", name: "SilkShield", rank: "member", level: 28, arenaElo: 1400, isOnline: true, joinedAt: "2025-03-10" },
      ],
      maxMembers: 20,
      level: 6,
      xp: 5800,
      xpToNextLevel: 7000,
      motto: "Wisdom protects better than any armor",
      createdAt: "2024-12-01",
      wins: 15,
      losses: 2,
    },
  ];
  return clans;
}

export async function createClan(name: string, tag: string, motto: string): Promise<Clan> {
  // Mock: deduct 1000 u2coin (handled by caller)
  const newClan: Clan = {
    id: `clan-${Date.now()}`,
    name,
    tag: tag.toUpperCase().slice(0, 4),
    leaderId: "player",
    members: [
      { id: "player", name: "You", rank: "leader", level: 25, arenaElo: 1200, isOnline: true, joinedAt: new Date().toISOString() },
    ],
    maxMembers: 20,
    level: 1,
    xp: 0,
    xpToNextLevel: 1000,
    motto,
    createdAt: new Date().toISOString(),
    wins: 0,
    losses: 0,
  };
  mockClans.push(newClan);
  mockMyClan = newClan;
  return newClan;
}

export async function joinClan(clanId: string): Promise<boolean> {
  const clan = mockClans.find((c) => c.id === clanId);
  if (!clan || clan.members.length >= clan.maxMembers) return false;
  clan.members.push({
    id: "player",
    name: "You",
    rank: "member",
    level: 25,
    arenaElo: 1200,
    isOnline: true,
    joinedAt: new Date().toISOString(),
  });
  mockMyClan = clan;
  return true;
}

export async function leaveClan(): Promise<boolean> {
  if (!mockMyClan) return false;
  mockMyClan.members = mockMyClan.members.filter((m) => m.id !== "player");
  mockMyClan = null;
  return true;
}

export async function promoteMember(memberId: string): Promise<boolean> {
  if (!mockMyClan) return false;
  const member = mockMyClan.members.find((m) => m.id === memberId);
  if (member && member.rank === "member") {
    member.rank = "officer";
    return true;
  }
  return false;
}

export async function kickMember(memberId: string): Promise<boolean> {
  if (!mockMyClan) return false;
  mockMyClan.members = mockMyClan.members.filter((m) => m.id !== memberId);
  return true;
}

export async function searchClans(query: string): Promise<Clan[]> {
  if (!query) return mockClans;
  const q = query.toLowerCase();
  return mockClans.filter(
    (c) => c.name.toLowerCase().includes(q) || c.tag.toLowerCase().includes(q)
  );
}

export async function getClanWars(): Promise<ClanWar[]> {
  return mockWars;
}

export async function getClanRanking(): Promise<Clan[]> {
  return [...mockClans].sort((a, b) => {
    const eloA = a.members.reduce((sum, m) => sum + m.arenaElo, 0);
    const eloB = b.members.reduce((sum, m) => sum + m.arenaElo, 0);
    return eloB - eloA;
  });
}

export function getMyClan(): Clan | null {
  return mockMyClan;
}
