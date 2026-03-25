const BASE = "/api/rooster-world";

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

// ============================================================
// CHARACTER
// ============================================================
export const getCharacter = () => apiFetch("/character");
export const getAllCharacters = () => apiFetch("/characters");
export const createCharacter = (data: {
  name: string;
  breed: string;
  gender: string;
  appearance?: object;
}) => apiFetch("/character", { method: "POST", body: JSON.stringify(data) });

export const savePosition = (data: { x: number; y: number; z: number; zoneId: string }) =>
  apiFetch("/save-position", { method: "POST", body: JSON.stringify(data) });

// ============================================================
// CARE
// ============================================================
export const careAction = (action: "feed" | "bathe" | "rest" | "play") =>
  apiFetch<{ value: number; happiness: number; cost: number }>("/care", {
    method: "POST",
    body: JSON.stringify({ action }),
  });

// ============================================================
// SHOP & INVENTORY
// ============================================================
export const getShop = () => apiFetch<object[]>("/shop");
export const buyItem = (itemId: string) =>
  apiFetch<{ balance: number; itemId: string }>("/shop/buy", {
    method: "POST",
    body: JSON.stringify({ itemId }),
  });
export const getInventory = () => apiFetch<object[]>("/inventory");
export const equipItem = (itemId: string, equip: boolean) =>
  apiFetch("/equip", { method: "POST", body: JSON.stringify({ itemId, equip }) });

// ============================================================
// ARENA
// ============================================================
export const findMatch = (roosterId: string, matchType = "ranked") =>
  apiFetch<{ matchId: string; status: string; message: string }>("/arena/find-match", {
    method: "POST",
    body: JSON.stringify({ roosterId, matchType }),
  });
export const getLiveMatches = () => apiFetch<object[]>("/arena/matches");
export const placeBet = (matchId: string, betOn: string, amount: number) =>
  apiFetch<{ betId: string; balance: number }>("/arena/bet", {
    method: "POST",
    body: JSON.stringify({ matchId, betOn, amount }),
  });
export const getArenaLeaderboard = (period = "alltime") =>
  apiFetch<object[]>(`/arena/leaderboard?period=${period}`);

// ============================================================
// EGGS & BREEDING
// ============================================================
export const getEggs = () => apiFetch<object[]>("/eggs");
export const breedRoosters = (parent1Id: string, parent2Id: string) =>
  apiFetch<{ eggId: string; hatchAt: string; rarity: string }>("/breed", {
    method: "POST",
    body: JSON.stringify({ parent1Id, parent2Id }),
  });
export const hatchEgg = (eggId: string) =>
  apiFetch<{ rooster: object }>("/eggs/hatch", {
    method: "POST",
    body: JSON.stringify({ eggId }),
  });

// ============================================================
// FOOD
// ============================================================
export const getFoodItems = () => apiFetch<object[]>("/food");
export const buyFood = (itemId: string) =>
  apiFetch<{ balance: number; itemId: string }>("/food/buy", {
    method: "POST",
    body: JSON.stringify({ itemId }),
  });

// ============================================================
// NPCs
// ============================================================
export const getNPCs = (zone: string) => apiFetch<object[]>(`/npcs?zone=${zone}`);
export const interactNPC = (npcId: string, interactionType: string) =>
  apiFetch<{ dialogue: string }>("/npc/interact", {
    method: "POST",
    body: JSON.stringify({ npcId, interactionType }),
  });

// ============================================================
// QUESTS
// ============================================================
export const getQuests = () =>
  apiFetch<{ available: object[]; active: object[]; completed: object[] }>("/quests");
export const acceptQuest = (questId: string, characterId: string) =>
  apiFetch<{ progressId: string }>("/quests/accept", {
    method: "POST",
    body: JSON.stringify({ questId, characterId }),
  });
export const completeQuest = (questId: string, characterId: string) =>
  apiFetch<{ xpRewarded: number; coinRewarded: number }>("/quests/complete", {
    method: "POST",
    body: JSON.stringify({ questId, characterId }),
  });
