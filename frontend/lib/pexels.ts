/**
 * Pexels API stub — returns null to render gradient fallbacks.
 * The Pexels image proxy route was removed as non-core.
 */
export interface PexelsResult {
  url: string;
  alt: string;
  photographer: string;
  width: number;
  height: number;
  videoUrl?: string;
  thumbnail?: string;
}

export async function fetchPexelsOne(
  _query: string,
  _type?: string,
  _orientation?: string,
): Promise<PexelsResult | null> {
  return null;
}
