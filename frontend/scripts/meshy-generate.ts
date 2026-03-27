/**
 * Meshy.ai 3D Asset Generator for RoosterVerse
 *
 * Generates voxel-style 3D models (GLB) via Meshy.ai Text-to-3D API v2
 * and saves them to public/models/rooster-world/ subdirectories.
 *
 * Usage:
 *   npx tsx scripts/meshy-generate.ts
 *   npx tsx scripts/meshy-generate.ts --dry-run
 *   npx tsx scripts/meshy-generate.ts --category roosters
 *   npx tsx scripts/meshy-generate.ts --category equipment --dry-run
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";

// ── ANSI Colors ──────────────────────────────────────────────────────────────

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
  blue: "\x1b[34m",
  white: "\x1b[37m",
  bgCyan: "\x1b[46m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
};

function log(icon: string, msg: string) {
  console.log(`  ${icon}  ${msg}`);
}
function logHeader(msg: string) {
  console.log(`\n${C.bgCyan}${C.bold} ${msg} ${C.reset}\n`);
}
function logSuccess(msg: string) {
  log(`${C.green}✓${C.reset}`, `${C.green}${msg}${C.reset}`);
}
function logSkip(msg: string) {
  log(`${C.yellow}⊘${C.reset}`, `${C.yellow}${msg}${C.reset}`);
}
function logFail(msg: string) {
  log(`${C.red}✗${C.reset}`, `${C.red}${msg}${C.reset}`);
}
function logInfo(msg: string) {
  log(`${C.cyan}→${C.reset}`, `${C.dim}${msg}${C.reset}`);
}
function logProgress(msg: string) {
  log(`${C.magenta}⟳${C.reset}`, `${C.magenta}${msg}${C.reset}`);
}

// ── Types ────────────────────────────────────────────────────────────────────

interface AssetDefinition {
  name: string;
  category: "roosters" | "nature" | "structures" | "equipment";
  subdir?: string;
  prompt: string;
  outputPath: string;
}

type TaskStatus = "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "EXPIRED";

interface MeshyTaskResponse {
  result: string;
}

interface MeshyStatusResponse {
  status: TaskStatus;
  progress: number;
  model_urls?: { glb?: string; fbx?: string; obj?: string };
}

// ── Constants ────────────────────────────────────────────────────────────────

const MESHY_BASE = "https://api.meshy.ai";
const RATE_LIMIT_MS = 500;
const POLL_INTERVAL_MS = 10_000;
const MAX_POLL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_RETRIES = 1;

const FRONTEND_DIR = resolve(__dirname, "..");
const MODELS_DIR = resolve(FRONTEND_DIR, "public/models/rooster-world");

// ── Asset Definitions ────────────────────────────────────────────────────────

const ROOSTER_BASE_PROMPT =
  "Voxel style muscular Indian fighting rooster, {breed_details}, game fowl stance, athletic build, sharp spurs on legs, fierce eyes, combat-ready posture, blocky minecraft-inspired, pixel art texture, chunky proportions, stylized voxel game character";

function roosterPrompt(breedDetails: string): string {
  return ROOSTER_BASE_PROMPT.replace("{breed_details}", breedDetails);
}

const ASSETS: AssetDefinition[] = [
  // ── Roosters (8 breeds) ──
  {
    name: "Shamo",
    category: "roosters",
    prompt: roosterPrompt("tall muscular Japanese game fowl, dark brown, pea comb, upright warrior stance"),
    outputPath: "roosters/shamo.glb",
  },
  {
    name: "Silkie",
    category: "roosters",
    prompt: roosterPrompt("compact fighting silkie, dark skin, tight white feathers, walnut comb, fierce"),
    outputPath: "roosters/silkie.glb",
  },
  {
    name: "Ogye",
    category: "roosters",
    prompt: roosterPrompt("all-black Korean fighting rooster, iridescent dark feathers, single comb, mystical"),
    outputPath: "roosters/ogye.glb",
  },
  {
    name: "Betong",
    category: "roosters",
    prompt: roosterPrompt("Thai betong game fowl, golden-brown, balanced athletic build, red single comb"),
    outputPath: "roosters/betong.glb",
  },
  {
    name: "Onagadori",
    category: "roosters",
    prompt: roosterPrompt("Japanese fighter rooster, red body, flowing long tail, single comb, agile"),
    outputPath: "roosters/onagadori.glb",
  },
  {
    name: "Malay",
    category: "roosters",
    prompt: roosterPrompt("tallest fighting rooster breed, muscular legs, pea comb, imposing stance"),
    outputPath: "roosters/malay.glb",
  },
  {
    name: "Cochin",
    category: "roosters",
    prompt: roosterPrompt("large powerful cochin fighter, golden spangled, feathered feet, heavy build"),
    outputPath: "roosters/cochin.glb",
  },
  {
    name: "Sumatra",
    category: "roosters",
    prompt: roosterPrompt("sleek black Indonesian fighter, long dark tail, triple spurs, assassin build"),
    outputPath: "roosters/sumatra.glb",
  },

  // ── Nature (5 models) ──
  {
    name: "Sakura Tree",
    category: "nature",
    prompt: "Japanese cherry blossom tree, pink flowers, voxel style, blocky, minecraft-inspired, pixel texture, stylized game asset",
    outputPath: "nature/sakura.glb",
  },
  {
    name: "Bamboo Cluster",
    category: "nature",
    prompt: "Bamboo cluster, green stalks, voxel style, blocky, minecraft-inspired, pixel texture, stylized game prop",
    outputPath: "nature/bamboo.glb",
  },
  {
    name: "Pine Tree",
    category: "nature",
    prompt: "Asian pine tree, curved branches, voxel style, blocky, minecraft-inspired, pixel texture, stylized game asset",
    outputPath: "nature/pine.glb",
  },
  {
    name: "Rock Formation",
    category: "nature",
    prompt: "Mossy rock formation, voxel style, blocky, minecraft-inspired, pixel texture, stylized game environment prop",
    outputPath: "nature/rocks.glb",
  },
  {
    name: "Bush",
    category: "nature",
    prompt: "Dense green bush, voxel style, blocky, minecraft-inspired, pixel texture, stylized low-poly game vegetation",
    outputPath: "nature/bush.glb",
  },

  // ── Structures (5 models) ──
  {
    name: "Torii Gate",
    category: "structures",
    prompt: "Japanese torii gate, red wood, traditional style, voxel style, blocky, minecraft-inspired, pixel texture, game asset",
    outputPath: "structures/torii.glb",
  },
  {
    name: "Temple",
    category: "structures",
    prompt: "Small Japanese wooden temple, dark roof tiles, voxel style, blocky, minecraft-inspired, pixel texture, game prop",
    outputPath: "structures/temple.glb",
  },
  {
    name: "Stone Lantern",
    category: "structures",
    prompt: "Japanese stone lantern, ishidoro, glowing, voxel style, blocky, minecraft-inspired, pixel texture, game asset",
    outputPath: "structures/lantern.glb",
  },
  {
    name: "Market Stall",
    category: "structures",
    prompt: "Asian night market food stall, wooden, lanterns, voxel style, blocky, minecraft-inspired, pixel texture, game prop",
    outputPath: "structures/market-stall.glb",
  },
  {
    name: "Chicken Coop",
    category: "structures",
    prompt: "Traditional wooden chicken coop, thatched roof, voxel style, blocky, minecraft-inspired, pixel texture, game asset",
    outputPath: "structures/chicken-coop.glb",
  },

  // ── Equipment (7 items) ──
  {
    name: "Wooden Spur",
    category: "equipment",
    subdir: "spurs",
    prompt: "Carved wooden rooster spur weapon, small blade, voxel style, blocky, game item",
    outputPath: "equipment/spurs/wooden-spur.glb",
  },
  {
    name: "Steel Blade",
    category: "equipment",
    subdir: "spurs",
    prompt: "Small steel blade for rooster spur, sharp, voxel style, blocky, game weapon",
    outputPath: "equipment/spurs/steel-blade.glb",
  },
  {
    name: "Gold Spur",
    category: "equipment",
    subdir: "spurs",
    prompt: "Ornate gold rooster spur weapon, decorated, voxel style, blocky, game item",
    outputPath: "equipment/spurs/gold-spur.glb",
  },
  {
    name: "Leather Wrap",
    category: "equipment",
    subdir: "spurs",
    prompt: "Leather wrapped rooster leg protector, voxel style, blocky, game armor",
    outputPath: "equipment/spurs/leather-wrap.glb",
  },
  {
    name: "Helmet",
    category: "equipment",
    subdir: "head",
    prompt: "Small metal helmet for fighting rooster, voxel style, blocky, game armor",
    outputPath: "equipment/head/helmet.glb",
  },
  {
    name: "Wing Blade",
    category: "equipment",
    subdir: "wings",
    prompt: "Small blade attachment for bird wing, voxel style, blocky, game weapon",
    outputPath: "equipment/wings/wing-blade.glb",
  },
  {
    name: "Leather Wing Armor",
    category: "equipment",
    subdir: "wings",
    prompt: "Leather wing armor for fighting bird, voxel style, blocky, game armor",
    outputPath: "equipment/wings/leather-wing-armor.glb",
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function loadApiKey(): string {
  // Try environment first
  if (process.env.MESHY_API_KEY) {
    return process.env.MESHY_API_KEY;
  }

  // Try .env.local
  const envPath = resolve(FRONTEND_DIR, ".env.local");
  if (existsSync(envPath)) {
    const content = readFileSync(envPath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eqIdx = trimmed.indexOf("=");
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      if (key === "MESHY_API_KEY") return val;
    }
  }

  // Try parent .env.local
  const parentEnvPath = resolve(FRONTEND_DIR, "../.env.local");
  if (existsSync(parentEnvPath)) {
    const content = readFileSync(parentEnvPath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eqIdx = trimmed.indexOf("=");
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      if (key === "MESHY_API_KEY") return val;
    }
  }

  return "";
}

function parseArgs(): { dryRun: boolean; category: string | null } {
  const args = process.argv.slice(2);
  let dryRun = false;
  let category: string | null = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dry-run") {
      dryRun = true;
    } else if (args[i] === "--category" && args[i + 1]) {
      category = args[i + 1];
      i++;
    }
  }

  return { dryRun, category };
}

function ensureDir(filePath: string): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

// ── Meshy API Client ─────────────────────────────────────────────────────────

async function meshyFetch<T>(
  apiKey: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${MESHY_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Meshy API ${res.status}: ${body}`);
  }

  return res.json() as Promise<T>;
}

async function createTask(apiKey: string, prompt: string): Promise<string> {
  const data = await meshyFetch<MeshyTaskResponse>(apiKey, "/openapi/v2/text-to-3d", {
    method: "POST",
    body: JSON.stringify({
      mode: "preview",
      prompt,
      art_style: "realistic",
      topology: "triangle",
      target_polycount: 30000,
    }),
  });

  return data.result;
}

async function pollTask(apiKey: string, taskId: string): Promise<MeshyStatusResponse> {
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_POLL_MS) {
    const status = await meshyFetch<MeshyStatusResponse>(
      apiKey,
      `/openapi/v2/text-to-3d/${taskId}`
    );

    if (status.status === "SUCCEEDED") return status;
    if (status.status === "FAILED" || status.status === "EXPIRED") {
      throw new Error(`Task ${taskId} ended with status: ${status.status}`);
    }

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    logProgress(`Status: ${status.status} | Progress: ${status.progress}% | Elapsed: ${elapsed}s`);

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(`Task ${taskId} timed out after ${MAX_POLL_MS / 1000}s`);
}

async function downloadGlb(url: string, outputPath: string): Promise<void> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) {
    throw new Error(`Download failed: ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  ensureDir(outputPath);
  writeFileSync(outputPath, buffer);
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function generateAsset(
  apiKey: string,
  asset: AssetDefinition,
  attempt: number = 0
): Promise<"success" | "fail"> {
  const fullPath = resolve(MODELS_DIR, asset.outputPath);

  try {
    // Create task
    const prompt =
      attempt > 0 ? `${asset.prompt}, high detail, centered composition` : asset.prompt;

    logInfo(`Creating task: "${prompt.slice(0, 80)}..."`);
    const taskId = await createTask(apiKey, prompt);
    logInfo(`Task ID: ${C.cyan}${taskId}${C.reset}`);

    await sleep(RATE_LIMIT_MS);

    // Poll until done
    const result = await pollTask(apiKey, taskId);

    if (!result.model_urls?.glb) {
      throw new Error("No GLB URL in response");
    }

    // Download
    logInfo(`Downloading GLB to ${C.blue}${asset.outputPath}${C.reset}`);
    await downloadGlb(result.model_urls.glb, fullPath);

    logSuccess(`${asset.name} saved (${asset.outputPath})`);
    return "success";
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    if (attempt < MAX_RETRIES) {
      logFail(`Attempt ${attempt + 1} failed for ${asset.name}: ${msg}`);
      logInfo("Retrying with modified prompt...");
      await sleep(RATE_LIMIT_MS);
      return generateAsset(apiKey, asset, attempt + 1);
    }

    logFail(`${asset.name} FAILED after ${attempt + 1} attempts: ${msg}`);
    return "fail";
  }
}

async function main() {
  const { dryRun, category } = parseArgs();

  console.log("");
  console.log(
    `${C.bold}${C.cyan}  ╔══════════════════════════════════════════════╗${C.reset}`
  );
  console.log(
    `${C.bold}${C.cyan}  ║   Meshy.ai 3D Generator — RoosterVerse      ║${C.reset}`
  );
  console.log(
    `${C.bold}${C.cyan}  ╚══════════════════════════════════════════════╝${C.reset}`
  );
  console.log("");

  // Filter assets by category
  let assets = [...ASSETS];
  if (category) {
    assets = assets.filter((a) => a.category === category);
    if (assets.length === 0) {
      logFail(`No assets found for category "${category}"`);
      logInfo(`Available: roosters, nature, structures, equipment`);
      process.exit(1);
    }
    logInfo(`Filtered to category: ${C.bold}${category}${C.reset} (${assets.length} assets)`);
  }

  // Check for existing files
  const toGenerate: AssetDefinition[] = [];
  let skipCount = 0;

  for (const asset of assets) {
    const fullPath = resolve(MODELS_DIR, asset.outputPath);
    if (existsSync(fullPath)) {
      logSkip(`${asset.name} already exists (${asset.outputPath})`);
      skipCount++;
    } else {
      toGenerate.push(asset);
    }
  }

  console.log("");
  logInfo(
    `Total: ${assets.length} | To generate: ${C.bold}${toGenerate.length}${C.reset}${C.dim} | Skipped: ${skipCount}`
  );

  if (toGenerate.length === 0) {
    logSuccess("All assets already exist. Nothing to generate.");
    return;
  }

  // Dry run mode
  if (dryRun) {
    logHeader("DRY RUN — Would generate:");
    for (const asset of toGenerate) {
      console.log(
        `  ${C.blue}[${asset.category}]${C.reset} ${C.bold}${asset.name}${C.reset}`
      );
      console.log(`    ${C.dim}→ ${asset.outputPath}${C.reset}`);
      console.log(`    ${C.dim}Prompt: "${asset.prompt.slice(0, 100)}..."${C.reset}`);
      console.log("");
    }
    logInfo(`${toGenerate.length} assets would be generated.`);
    return;
  }

  // Load API key
  const apiKey = loadApiKey();
  if (!apiKey) {
    logFail("MESHY_API_KEY not found!");
    logInfo("Set it in .env.local or as environment variable:");
    console.log(`    ${C.dim}MESHY_API_KEY=your-api-key-here${C.reset}`);
    process.exit(1);
  }
  logSuccess(`API key loaded (${apiKey.slice(0, 8)}...)`);

  // Ensure output directories
  const dirs = [
    "roosters",
    "nature",
    "structures",
    "equipment/spurs",
    "equipment/head",
    "equipment/wings",
  ];
  for (const dir of dirs) {
    const fullDir = resolve(MODELS_DIR, dir);
    if (!existsSync(fullDir)) {
      mkdirSync(fullDir, { recursive: true });
    }
  }

  // Generate
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < toGenerate.length; i++) {
    const asset = toGenerate[i];
    logHeader(
      `[${i + 1}/${toGenerate.length}] ${asset.category.toUpperCase()} — ${asset.name}`
    );

    const result = await generateAsset(apiKey, asset);
    if (result === "success") successCount++;
    else failCount++;

    // Rate limit between tasks
    if (i < toGenerate.length - 1) {
      await sleep(RATE_LIMIT_MS);
    }
  }

  // Summary
  console.log("");
  console.log(
    `${C.bold}${C.cyan}  ╔══════════════════════════════════════════════╗${C.reset}`
  );
  console.log(
    `${C.bold}${C.cyan}  ║                  SUMMARY                     ║${C.reset}`
  );
  console.log(
    `${C.bold}${C.cyan}  ╚══════════════════════════════════════════════╝${C.reset}`
  );
  console.log("");
  logSuccess(`Generated: ${successCount}`);
  if (failCount > 0) logFail(`Failed: ${failCount}`);
  logSkip(`Skipped (existing): ${skipCount}`);
  logInfo(`Total assets: ${assets.length}`);
  console.log("");

  if (failCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  logFail(`Fatal error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
