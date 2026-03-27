/**
 * Meshy GLB Loader — downloads Meshy-generated 3D models and caches them
 * for use in rooster-world. Models are saved to /public/models/rooster-world/roosters/
 * via the API proxy or loaded directly from Meshy CDN URLs.
 */

const MESHY_CACHE_KEY = "u2algo_meshy_models";

interface MeshyCachedModel {
  meshyTaskId: string;
  glbUrl: string;
  thumbnailUrl?: string;
  createdAt: number;
  prompt: string;
}

/** Get cached Meshy model URLs from localStorage */
export function getCachedMeshyModels(): MeshyCachedModel[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(MESHY_CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Cache a Meshy model URL after generation */
export function cacheMeshyModel(model: MeshyCachedModel): void {
  if (typeof window === "undefined") return;
  const existing = getCachedMeshyModels();
  // Keep last 10 models
  const updated = [model, ...existing.filter((m) => m.meshyTaskId !== model.meshyTaskId)].slice(0, 10);
  localStorage.setItem(MESHY_CACHE_KEY, JSON.stringify(updated));
}

/** Get the GLB URL for a Meshy-generated model by task ID */
export function getMeshyGlbUrl(taskId: string): string | null {
  const models = getCachedMeshyModels();
  const found = models.find((m) => m.meshyTaskId === taskId);
  return found?.glbUrl ?? null;
}

/**
 * Start a Meshy 3D model generation job.
 * Uses the games API proxy at /api/meshy.
 */
export async function generateMeshyModel(
  prompt: string,
  options?: { artStyle?: string; apiBase?: string },
): Promise<{ taskId: string }> {
  const base = options?.apiBase ?? "";
  const res = await fetch(`${base}/api/meshy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      artStyle: options?.artStyle ?? "realistic",
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error ?? `Meshy generation failed: ${res.status}`);
  }

  const data = await res.json();
  return { taskId: data.result ?? data.id ?? data.taskId };
}

/**
 * Poll Meshy task status until complete.
 * Returns the GLB download URL.
 */
export async function pollMeshyTask(
  taskId: string,
  options?: { apiBase?: string; maxAttempts?: number; intervalMs?: number },
): Promise<{ glbUrl: string; thumbnailUrl?: string }> {
  const base = options?.apiBase ?? "";
  const maxAttempts = options?.maxAttempts ?? 60;
  const interval = options?.intervalMs ?? 5000;

  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${base}/api/meshy?taskId=${encodeURIComponent(taskId)}`);
    if (!res.ok) throw new Error(`Meshy poll failed: ${res.status}`);

    const data = await res.json();
    const status = data.status;

    if (status === "SUCCEEDED") {
      const glbUrl = data.model_urls?.glb ?? data.model_url ?? "";
      const thumbnailUrl = data.thumbnail_url;
      return { glbUrl, thumbnailUrl };
    }

    if (status === "FAILED" || status === "EXPIRED") {
      throw new Error(`Meshy task ${status}: ${data.message ?? "unknown error"}`);
    }

    // Still processing — wait and retry
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error("Meshy task timed out");
}
