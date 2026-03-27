/**
 * Seeded pseudo-random number generator (Lehmer / Park-Miller).
 * Deterministic: same seed → same sequence. Safe for SSR + React Compiler.
 */
export function seededRandom(seed: number) {
  let s = Math.max(1, Math.abs(Math.round(seed)));
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
