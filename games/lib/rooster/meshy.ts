/**
 * @file games/lib/rooster/meshy.ts
 * Client-side helpers for Meshy text-to-3D via the /api/meshy proxy route.
 *
 * Two-stage flow:
 *   1. requestPreviewModel  → taskId (preview, ~60 s)
 *   2. requestRefineModel   → taskId (refine, ~120 s)
 *
 * Polling uses recursive setTimeout (not setInterval) so a slow response
 * never queues a second poll before the first one completes.
 */

import type { RoosterStyle, Rooster } from "./types";
import { getAccessToken } from "@/lib/auth";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const POLLING_INTERVAL_MS = 5_000;
export const MAX_POLLS = 60; // 5 minutes total (60 × 5 s)

/** Meshy thumbnail URLs expire after 3 days. */
const THUMBNAIL_TTL_MS = 3 * 24 * 60 * 60 * 1_000;

// ---------------------------------------------------------------------------
// Prompt helpers
// ---------------------------------------------------------------------------

/**
 * Generate an optimised Meshy prompt for a rooster.
 * Kept under 600 characters to stay within Meshy's recommended limit.
 */
export function generateRoosterPrompt(style: RoosterStyle, name: string): string {
  const patternDesc: Record<RoosterStyle["pattern"], string> = {
    solid: "smooth solid-coloured feathers",
    striped: "bold striped feather pattern",
    spotted: "spotted feather pattern",
    flame: "flame-like feathers with glowing ember tips and a fire aura",
    ice: "frost-crystal feathers with an icy blue sheen",
    shadow: "dark mist swirling around the body with glowing mysterious eyes",
  };

  const sizeDesc: Record<RoosterStyle["size"], string> = {
    small: "lean and fast, small frame",
    medium: "balanced muscular build",
    large: "bulky and powerful, large frame",
  };

  const parts = [
    `Fierce cartoon battle rooster named ${name.slice(0, 20)}, standing in an aggressive combat stance.`,
    `Body: ${style.bodyColor}, comb: ${style.combColor}, tail feathers: ${style.tailColor}.`,
    `${patternDesc[style.pattern]}.`,
    `${sizeDesc[style.size]}.`,
    "Low-poly stylised 3D game asset, clean topology, single character, white background.",
  ];

  return parts.join(" ").slice(0, 600);
}

/**
 * Standard negative prompt that keeps the model focused on a clean game asset.
 */
export function generateNegativePrompt(): string {
  return (
    "ugly, deformed, blurry, low quality, realistic photo, human, multiple characters, " +
    "background scenery, text, watermark, nsfw, grainy, noisy"
  );
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

async function authedPost(body: unknown): Promise<Response> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required.");

  return fetch("/api/meshy", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Start a preview-mode Meshy task for the rooster.
 * Returns the task ID immediately — generation happens asynchronously.
 */
export async function requestPreviewModel(
  style: RoosterStyle,
  name: string,
): Promise<{ taskId: string }> {
  const res = await authedPost({
    mode: "preview",
    prompt: generateRoosterPrompt(style, name),
    negative_prompt: generateNegativePrompt(),
    model: "latest",
  });

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error((err as { error?: string })?.error ?? `Meshy request failed: ${res.status}`);
  }

  const data = (await res.json()) as { result?: string };
  const taskId = data.result;
  if (!taskId) throw new Error("Meshy did not return a task ID.");
  return { taskId };
}

/**
 * Start a refine-mode Meshy task from a completed preview task.
 * Returns the refine task ID.
 */
export async function requestRefineModel(previewTaskId: string): Promise<{ taskId: string }> {
  const res = await authedPost({
    mode: "refine",
    previewTaskId,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error((err as { error?: string })?.error ?? `Meshy refine request failed: ${res.status}`);
  }

  const data = (await res.json()) as { result?: string };
  const taskId = data.result;
  if (!taskId) throw new Error("Meshy did not return a refine task ID.");
  return { taskId };
}

export interface MeshyPollResult {
  status: string;
  progress: number;
  thumbnailUrl?: string;
  modelUrl?: string;
}

/**
 * Poll the status of a Meshy task once.
 */
export async function pollModelStatus(taskId: string): Promise<MeshyPollResult> {
  const res = await fetch(`/api/meshy?taskId=${encodeURIComponent(taskId)}`, {
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Meshy status check failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    status?: string;
    progress?: number;
    thumbnailUrl?: string;
    modelUrl?: string;
  };

  return {
    status: data.status ?? "UNKNOWN",
    progress: data.progress ?? 0,
    thumbnailUrl: data.thumbnailUrl ?? undefined,
    modelUrl: data.modelUrl ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Long-running polling loop
// ---------------------------------------------------------------------------

export interface PollingHandle {
  cancel: () => void;
}

/**
 * Start polling a Meshy task with recursive setTimeout.
 * Calls onProgress on each poll, onComplete when SUCCEEDED, onError on failure.
 *
 * @returns A handle with a cancel() method.
 */
export function startPolling(
  taskId: string,
  onProgress: (progress: number, status: string) => void,
  onComplete: (result: MeshyPollResult) => void,
  onError: (err: Error) => void,
): PollingHandle {
  let cancelled = false;
  let pollCount = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  function scheduleNext() {
    if (cancelled) return;
    timeoutId = setTimeout(tick, POLLING_INTERVAL_MS);
  }

  async function tick() {
    if (cancelled) return;

    if (pollCount >= MAX_POLLS) {
      onError(new Error("3D model generation timed out after 5 minutes."));
      return;
    }

    pollCount++;

    try {
      const result = await pollModelStatus(taskId);
      if (cancelled) return;

      onProgress(result.progress, result.status);

      if (result.status === "SUCCEEDED") {
        onComplete(result);
        return;
      }

      if (result.status === "FAILED" || result.status === "EXPIRED") {
        onError(new Error(`3D model generation ${result.status.toLowerCase()}.`));
        return;
      }

      // Still in progress — schedule the next poll
      scheduleNext();
    } catch (err) {
      if (cancelled) return;
      onError(err instanceof Error ? err : new Error(String(err)));
    }
  }

  // Kick off immediately after first interval
  scheduleNext();

  return {
    cancel() {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
    },
  };
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

/**
 * Returns true if the rooster's Meshy thumbnail URL has passed the 3-day expiry.
 */
export function isThumbnailExpired(rooster: Rooster): boolean {
  if (!rooster.thumbnailUrl) return false;
  if (!rooster.thumbnailExpiry) {
    // Fall back to createdAt + TTL if expiry was never recorded
    return Date.now() - rooster.createdAt > THUMBNAIL_TTL_MS;
  }
  return Date.now() > rooster.thumbnailExpiry;
}
