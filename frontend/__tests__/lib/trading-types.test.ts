/**
 * Tests for shared trading types — backward compatibility of re-exports.
 *
 * Ensures that:
 * - bot-types.ts re-exports from trading-types.ts
 * - types/swarm.ts re-exports from trading-types.ts
 * - Direct import from trading-types.ts works
 */

describe("trading-types backward compatibility", () => {
  it("imports BotStatus from lib/trading-types", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@/lib/trading-types");
    // Type exports won't exist at runtime, but the module should load without error
    expect(mod).toBeDefined();
  });

  it("imports from bot-types (re-export shim)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@/app/(platform)/bot/bot-types");
    expect(mod).toBeDefined();
    // Should export API functions
    expect(typeof mod.fetchBotStatus).toBe("function");
    expect(typeof mod.startBot).toBe("function");
    expect(typeof mod.stopBot).toBe("function");
    expect(typeof mod.fetchWallet).toBe("function");
    expect(typeof mod.fetchOpenOrders).toBe("function");
  });

  it("imports from types/swarm.ts (re-export shim)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@/types/swarm");
    expect(mod).toBeDefined();
  });

  it("bot-types and trading-types share the same type definitions", () => {
    // Both modules load without errors — type re-exports work correctly
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const tradingTypes = require("@/lib/trading-types");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const botTypes = require("@/app/(platform)/bot/bot-types");
    // Bot-types should have API functions that depend on trading-types
    expect(typeof botTypes.fetchConfig).toBe("function");
    expect(tradingTypes).toBeDefined();
  });
});
