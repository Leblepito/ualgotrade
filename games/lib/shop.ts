/**
 * u2Coin Shop — cosmetic items purchased with virtual currency.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 * All state in localStorage. No backend dependency.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  cost: number;
  category: "border" | "theme" | "boost" | "badge";
  effect: string; // CSS class or value
  duration?: number; // ms, undefined = permanent
}

export interface OwnedItem {
  id: string;
  purchasedAt: string; // ISO
  expiresAt: string | null; // ISO or null for permanent
}

// ---------------------------------------------------------------------------
// Shop Catalog
// ---------------------------------------------------------------------------

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "gold_border",
    name: "Gold Border",
    description: "Golden avatar border",
    icon: "🥇",
    cost: 500,
    category: "border",
    effect: "ring-yellow-400",
  },
  {
    id: "neon_border",
    name: "Neon Border",
    description: "Cyan neon avatar glow",
    icon: "💠",
    cost: 800,
    category: "border",
    effect: "ring-cyan-400",
  },
  {
    id: "neon_theme",
    name: "Neon Theme",
    description: "Cyan accent override",
    icon: "🎨",
    cost: 1000,
    category: "theme",
    effect: "theme-neon",
  },
  {
    id: "xp_boost_24h",
    name: "XP Boost (24h)",
    description: "1.5x XP for 24 hours",
    icon: "⚡",
    cost: 2000,
    category: "boost",
    effect: "xp-1.5x",
    duration: 24 * 60 * 60 * 1000,
  },
  {
    id: "lucky_charm",
    name: "Lucky Charm",
    description: "Animated profile badge",
    icon: "🍀",
    cost: 3000,
    category: "badge",
    effect: "badge-lucky",
  },
  {
    id: "fire_badge",
    name: "Fire Badge",
    description: "Animated fire profile badge",
    icon: "🔥",
    cost: 5000,
    category: "badge",
    effect: "badge-fire",
  },
];

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const SHOP_KEY = "u2algo_games_shop";

function loadOwned(): OwnedItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SHOP_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOwned(items: OwnedItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SHOP_KEY, JSON.stringify(items));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Get all owned items (filters out expired boosts) */
export function getOwnedItems(): OwnedItem[] {
  const items = loadOwned();
  const now = new Date().toISOString();
  return items.filter((item) => !item.expiresAt || item.expiresAt > now);
}

/** Check if player owns a specific item (and it hasn't expired) */
export function ownsItem(itemId: string): boolean {
  return getOwnedItems().some((i) => i.id === itemId);
}

/**
 * Purchase an item. Validates balance, deducts coins via server API,
 * and records ownership atomically in localStorage.
 * Returns { success, message, cost }.
 */
export async function purchaseItem(
  itemId: string,
  currentBalance: number,
  deductCoins: (amount: number) => Promise<boolean>,
): Promise<{ success: boolean; message: string; cost: number }> {
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return { success: false, message: "Item not found.", cost: 0 };

  // Already owned (permanent items)
  if (!item.duration && ownsItem(itemId)) {
    return { success: false, message: "You already own this item.", cost: 0 };
  }

  // Timed items: debounce — check if active boost already exists
  if (item.duration && ownsItem(itemId)) {
    return { success: false, message: "Boost already active.", cost: 0 };
  }

  // Balance check
  if (currentBalance < item.cost) {
    return { success: false, message: "Insufficient u2Coin balance.", cost: 0 };
  }

  // Deduct coins first (server or local)
  const deducted = await deductCoins(item.cost);
  if (!deducted) {
    return { success: false, message: "Failed to deduct coins.", cost: 0 };
  }

  // Record ownership after successful deduction
  const owned = loadOwned();
  const now = new Date();
  const expiresAt = item.duration
    ? new Date(now.getTime() + item.duration).toISOString()
    : null;

  owned.push({
    id: itemId,
    purchasedAt: now.toISOString(),
    expiresAt,
  });

  saveOwned(owned);
  return { success: true, message: `Purchased ${item.name}!`, cost: item.cost };
}

/** Check if XP boost is active */
export function hasXPBoost(): boolean {
  return getOwnedItems().some((i) => i.id === "xp_boost_24h");
}

/** Get active badges */
export function getActiveBadges(): ShopItem[] {
  const owned = getOwnedItems();
  return SHOP_ITEMS.filter(
    (item) => item.category === "badge" && owned.some((o) => o.id === item.id),
  );
}
