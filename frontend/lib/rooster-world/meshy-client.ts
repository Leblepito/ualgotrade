// ============================================================
// ROOSTER WORLD — MESHY.AI 3D ASSET PIPELINE
// Text-to-3D generation, task monitoring, GLB download
// ============================================================

export interface MeshyTask {
  id: string;
  status: "pending" | "in_progress" | "succeeded" | "failed";
  progress: number; // 0-100
  modelUrl?: string; // GLB download URL
  thumbnailUrl?: string;
  createdAt: string;
}

export interface MeshyGenerateRequest {
  prompt: string;
  style?: "realistic" | "cartoon" | "low-poly" | "sculpture";
  negativePrompt?: string;
}

// ============================================================
// ASSET CATALOGS
// ============================================================

export const ROOSTER_PROMPTS: Record<string, string> = {
  shamo:
    "Tall muscular Japanese Shamo fighting rooster, realistic feathers, red comb, aggressive stance, game art style",
  aseel:
    "Broad-chested Indian Aseel rooster, thick brown feathers, powerful legs, defensive stance, game art style",
  thai_game:
    "Elegant golden Thai Game rooster, long flowing tail, balanced stance, game art style",
  silkie:
    "Fluffy white Chinese Silkie chicken, silk-like feathers covering entire body, blue comb, mystical aura, game art style",
  ogye:
    "Jet black Korean Ogye rooster, black skin black feathers black comb, red eyes, assassin stance, game art style",
  onagadori:
    "Graceful Japanese Onagadori rooster, extremely long flowing tail feathers over 1 meter, white and red, legendary aura, game art style",
};

export const ENVIRONMENT_PROMPTS: Record<string, string> = {
  sakura_tree:
    "Cherry blossom tree, pink flowers, twisted trunk, Japanese garden style, low poly game asset",
  torii_gate:
    "Red Japanese torii gate, traditional style, wooden, low poly game asset",
  bamboo_cluster:
    "Green bamboo grove cluster, tall stalks, dense, low poly game asset",
  stone_lantern:
    "Japanese stone lantern, moss covered, warm glow, low poly game asset",
  zen_temple:
    "Small Japanese zen temple, wooden, curved roof, low poly game asset",
};

// ============================================================
// API CLIENT
// ============================================================

const API_BASE = "/api/meshy";

export async function textTo3D(
  prompt: string,
  style: MeshyGenerateRequest["style"] = "low-poly"
): Promise<string> {
  const res = await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "text-to-3d", prompt, style }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error((err as { error?: string }).error || `Meshy API error: ${res.status}`);
  }

  const data = (await res.json()) as { taskId: string };
  return data.taskId;
}

export async function getTaskStatus(taskId: string): Promise<MeshyTask> {
  const res = await fetch(`${API_BASE}?taskId=${encodeURIComponent(taskId)}`, {
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Failed to get task status: ${res.status}`);
  }

  return res.json() as Promise<MeshyTask>;
}

export async function pollUntilComplete(
  taskId: string,
  onProgress?: (progress: number) => void,
  maxWaitMs = 300_000 // 5 minutes
): Promise<MeshyTask> {
  const start = Date.now();
  const POLL_INTERVAL = 3000;

  while (Date.now() - start < maxWaitMs) {
    const task = await getTaskStatus(taskId);
    onProgress?.(task.progress);

    if (task.status === "succeeded" || task.status === "failed") {
      return task;
    }

    await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }

  throw new Error("Task timed out");
}

export async function downloadGLB(url: string): Promise<Blob> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  return res.blob();
}

// ============================================================
// BATCH GENERATION
// ============================================================

export async function generateRoosterModel(
  breedId: string,
  onProgress?: (progress: number) => void
): Promise<MeshyTask> {
  const prompt = ROOSTER_PROMPTS[breedId];
  if (!prompt) throw new Error(`Unknown breed: ${breedId}`);

  const taskId = await textTo3D(prompt, "low-poly");
  return pollUntilComplete(taskId, onProgress);
}

export async function generateEnvironmentAsset(
  assetId: string,
  onProgress?: (progress: number) => void
): Promise<MeshyTask> {
  const prompt = ENVIRONMENT_PROMPTS[assetId];
  if (!prompt) throw new Error(`Unknown asset: ${assetId}`);

  const taskId = await textTo3D(prompt, "low-poly");
  return pollUntilComplete(taskId, onProgress);
}

// Cache tracking
const generatedAssets = new Map<string, string>(); // key → model URL

export function getCachedModelUrl(key: string): string | undefined {
  return generatedAssets.get(key);
}

export function setCachedModelUrl(key: string, url: string): void {
  generatedAssets.set(key, url);
}

export function getAllCatalogKeys(): { roosters: string[]; environments: string[] } {
  return {
    roosters: Object.keys(ROOSTER_PROMPTS),
    environments: Object.keys(ENVIRONMENT_PROMPTS),
  };
}
