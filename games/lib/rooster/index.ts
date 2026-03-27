/**
 * @file games/lib/rooster/index.ts
 * Barrel file — re-exports the complete public API for the Rooster Arena module.
 *
 * Import order is significant for the type checker:
 *   types first, then stat/move utilities, then battle engine, then AI, then storage.
 * This guarantees no circular-dependency issues regardless of bundler resolution order.
 */

export * from "./types";
export * from "./moves";
export * from "./stats";
export * from "./battle";
export * from "./ai";
export * from "./storage";
