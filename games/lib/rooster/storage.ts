/**
 * @file games/lib/rooster/storage.ts
 * Persistent localStorage storage for rooster data.
 *
 * Exposes:
 *   - roosterStorage singleton (implements RoosterStorage interface)
 *   - getStorageUsage()
 *   - exportRoosters()
 *   - importRoosters()
 *   - Legacy stand-alone helpers for callers of the old flat API
 *
 * All class methods are wrapped in try/catch so storage failures are silent
 * rather than crashing the UI. IDs are generated with crypto.randomUUID().
 */

import type { Rooster, RoosterStorage } from "./types";

const STORAGE_KEY = "u2algo_roosters";
const ACTIVE_KEY = "u2algo_active_rooster";
const ROSTER_LIMIT = 10;

// ---------------------------------------------------------------------------
// SSR guard
// ---------------------------------------------------------------------------

/**
 * Returns true if localStorage is accessible in the current environment.
 * Returns false during SSR / Node.js.
 */
function isStorageAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const probe = "__u2algo_storage_probe__";
    localStorage.setItem(probe, probe);
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Minimal shape check to guard against corrupt JSON entries.
 * Verifies only the fields required to render a rooster card.
 */
function isValidRooster(value: unknown): value is Rooster {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r["id"] === "string" &&
    typeof r["name"] === "string" &&
    typeof r["level"] === "number" &&
    typeof r["stats"] === "object" &&
    r["stats"] !== null &&
    typeof r["style"] === "object" &&
    r["style"] !== null
  );
}

// ---------------------------------------------------------------------------
// Class
// ---------------------------------------------------------------------------

/**
 * localStorage-backed implementation of RoosterStorage.
 * Safe to call from both client and server environments.
 */
class LocalRoosterStorage implements RoosterStorage {
  /** Persists or updates a rooster (upsert by id). Enforces ROSTER_LIMIT for new entries. */
  saveRooster(rooster: Rooster): void {
    if (!isStorageAvailable()) return;
    try {
      const existing = this.loadRoosters();
      const idx = existing.findIndex((r) => r.id === rooster.id);
      if (idx !== -1) {
        existing[idx] = rooster;
      } else {
        if (existing.length >= ROSTER_LIMIT) {
          console.warn("[RoosterStorage] Roster limit reached, cannot save new rooster.");
          return;
        }
        existing.push(rooster);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    } catch (err) {
      console.error("[RoosterStorage] saveRooster failed:", err);
    }
  }

  /** Returns all stored roosters that pass shape validation. */
  loadRoosters(): Rooster[] {
    if (!isStorageAvailable()) return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidRooster);
    } catch (err) {
      console.error("[RoosterStorage] loadRoosters failed:", err);
      return [];
    }
  }

  /** Removes a rooster by id, also clearing the active pointer if it matches. */
  deleteRooster(id: string): void {
    if (!isStorageAvailable()) return;
    try {
      const roosters = this.loadRoosters().filter((r) => r.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(roosters));
      if (this.getActiveRoosterId() === id) {
        localStorage.removeItem(ACTIVE_KEY);
      }
    } catch (err) {
      console.error("[RoosterStorage] deleteRooster failed:", err);
    }
  }

  /** Returns the id of the currently active rooster, or null. */
  getActiveRoosterId(): string | null {
    if (!isStorageAvailable()) return null;
    try {
      return localStorage.getItem(ACTIVE_KEY);
    } catch {
      return null;
    }
  }

  /** Persists the active rooster id. */
  setActiveRoosterId(id: string): void {
    if (!isStorageAvailable()) return;
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch (err) {
      console.error("[RoosterStorage] setActiveRoosterId failed:", err);
    }
  }
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

/** Shared storage instance — use this throughout the app. */
export const roosterStorage = new LocalRoosterStorage();

// ---------------------------------------------------------------------------
// Utility exports
// ---------------------------------------------------------------------------

/**
 * Returns the current rooster count and per-device roster limit.
 *
 * @returns `{ count: number; limit: number }`
 */
export function getStorageUsage(): { count: number; limit: number } {
  return {
    count: roosterStorage.loadRoosters().length,
    limit: ROSTER_LIMIT,
  };
}

/**
 * Serialises all roosters to a JSON string suitable for download or clipboard.
 *
 * @returns JSON string of the rooster array.
 */
export function exportRoosters(): string {
  return JSON.stringify(roosterStorage.loadRoosters(), null, 2);
}

/**
 * Parses a JSON string (from exportRoosters or manual edit), validates entries,
 * and saves valid roosters up to ROSTER_LIMIT. Existing ids are overwritten.
 *
 * @param json JSON string to import.
 * @returns The number of roosters successfully imported.
 */
export function importRoosters(json: string): number {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return 0;

    const valid = parsed.filter(isValidRooster);
    let count = 0;

    for (const rooster of valid) {
      if (getStorageUsage().count >= ROSTER_LIMIT) break;
      roosterStorage.saveRooster(rooster);
      count++;
    }

    return count;
  } catch (err) {
    console.error("[RoosterStorage] importRoosters failed:", err);
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Legacy stand-alone helpers
// (kept for callers that relied on the previous flat-function storage.ts)
// ---------------------------------------------------------------------------

/**
 * Generates a UUID for a new rooster using the Web Crypto API.
 * Prefer calling crypto.randomUUID() directly in new code.
 */
export function generateId(): string {
  return crypto.randomUUID();
}

/** Convenience wrapper: load all roosters. */
export function loadRoosters(): Rooster[] {
  return roosterStorage.loadRoosters();
}

/** Convenience wrapper: upsert a rooster. */
export function saveRooster(rooster: Rooster): void {
  roosterStorage.saveRooster(rooster);
}

/** Convenience wrapper: delete a rooster by id. */
export function deleteRooster(id: string): void {
  roosterStorage.deleteRooster(id);
}

/**
 * Sets or clears the active rooster id.
 * @param id New active id, or null to deselect.
 */
export function setActiveRooster(id: string | null): void {
  if (!isStorageAvailable()) return;
  try {
    if (id === null) {
      localStorage.removeItem(ACTIVE_KEY);
    } else {
      roosterStorage.setActiveRoosterId(id);
    }
  } catch {
    // silent — non-critical UI preference
  }
}

/**
 * Returns the full Rooster object for the currently active rooster, or null.
 */
export function getActiveRooster(): Rooster | null {
  const id = roosterStorage.getActiveRoosterId();
  if (!id) return null;
  return roosterStorage.loadRoosters().find((r) => r.id === id) ?? null;
}
