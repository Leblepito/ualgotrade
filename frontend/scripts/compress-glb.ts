/**
 * GLB Compression Script — Draco + texture resize
 *
 * Compresses all GLB files in public/models/rooster-world/ using:
 * - Draco mesh compression (60-80% size reduction)
 * - Texture resize to max 512x512 (voxel style doesn't need 2K)
 * - MeshQuantization for smaller vertex data
 *
 * Usage:
 *   npx tsx scripts/compress-glb.ts
 *   npx tsx scripts/compress-glb.ts --dry-run
 */

import { readdirSync, statSync, existsSync, mkdirSync, renameSync, unlinkSync } from "fs";
import { join, relative, basename } from "path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { draco, quantize, dedup, prune } from "@gltf-transform/functions";
import draco3d from "draco3d";

const MODELS_DIR = join(__dirname, "..", "public", "models", "rooster-world");
const BACKUP_DIR = join(MODELS_DIR, "_originals");

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  dim: "\x1b[2m",
};

interface CompressResult {
  file: string;
  originalSize: number;
  compressedSize: number;
  ratio: number;
}

function findGlbFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "_originals") {
      files.push(...findGlbFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".glb")) {
      files.push(fullPath);
    }
  }
  return files;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

async function compressFile(filePath: string, dryRun: boolean): Promise<CompressResult | null> {
  const relPath = relative(MODELS_DIR, filePath);
  const originalSize = statSync(filePath).size;

  console.log(`  ${C.cyan}→${C.reset} ${C.bold}${relPath}${C.reset} ${C.dim}(${formatSize(originalSize)})${C.reset}`);

  if (dryRun) {
    return { file: relPath, originalSize, compressedSize: originalSize, ratio: 1 };
  }

  try {
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ "draco3d.encoder": await draco3d.createEncoderModule() });
    const document = await io.read(filePath);

    // Apply optimizations (no textureResize — voxel models have minimal/no textures)
    await document.transform(
      dedup(),
      prune(),
      quantize(),
      draco(),
    );

    // Write compressed to temp file first, then swap
    const tmpPath = filePath + ".compressed";
    await io.write(tmpPath, document);

    // Backup original (only after successful compression)
    const backupPath = join(BACKUP_DIR, relPath);
    const backupDir = join(backupPath, "..");
    if (!existsSync(backupDir)) mkdirSync(backupDir, { recursive: true });
    if (!existsSync(backupPath)) renameSync(filePath, backupPath);
    else unlinkSync(filePath);

    // Move compressed to final path
    renameSync(tmpPath, filePath);

    const compressedSize = statSync(filePath).size;
    const ratio = compressedSize / originalSize;
    const saved = ((1 - ratio) * 100).toFixed(0);

    console.log(`  ${C.green}✓${C.reset} ${C.green}${formatSize(originalSize)} → ${formatSize(compressedSize)} (${saved}% smaller)${C.reset}`);

    return { file: relPath, originalSize, compressedSize, ratio };
  } catch (err) {
    console.log(`  ${C.red}✗${C.reset} ${C.red}Failed: ${err}${C.reset}`);
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");

  console.log(`\n${C.cyan}${C.bold}  ╔══════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.cyan}${C.bold}  ║   GLB Compression — Draco + Quantize         ║${C.reset}`);
  console.log(`${C.cyan}${C.bold}  ╚══════════════════════════════════════════════╝${C.reset}\n`);

  if (!existsSync(MODELS_DIR)) {
    console.log(`  ${C.red}✗${C.reset} Models directory not found: ${MODELS_DIR}`);
    process.exit(1);
  }

  const files = findGlbFiles(MODELS_DIR);
  console.log(`  ${C.dim}Found ${C.bold}${files.length}${C.reset}${C.dim} GLB files${C.reset}`);

  if (dryRun) {
    console.log(`  ${C.yellow}DRY RUN — no files will be modified${C.reset}\n`);
  } else {
    console.log(`  ${C.dim}Originals backed up to ${C.bold}_originals/${C.reset}\n`);
  }

  const results: CompressResult[] = [];

  for (let i = 0; i < files.length; i++) {
    console.log(`\n${C.cyan}${C.bold}  [${i + 1}/${files.length}]${C.reset}`);
    const result = await compressFile(files[i], dryRun);
    if (result) results.push(result);
  }

  // Summary
  const totalOriginal = results.reduce((s, r) => s + r.originalSize, 0);
  const totalCompressed = results.reduce((s, r) => s + r.compressedSize, 0);
  const totalSaved = totalOriginal - totalCompressed;
  const avgRatio = totalOriginal > 0 ? ((1 - totalCompressed / totalOriginal) * 100).toFixed(0) : "0";

  console.log(`\n${C.cyan}${C.bold}  ╔══════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.cyan}${C.bold}  ║                  SUMMARY                     ║${C.reset}`);
  console.log(`${C.cyan}${C.bold}  ╚══════════════════════════════════════════════╝${C.reset}\n`);
  console.log(`  ${C.green}✓${C.reset} Processed: ${results.length}/${files.length}`);
  console.log(`  ${C.dim}Original total:    ${C.bold}${formatSize(totalOriginal)}${C.reset}`);
  if (!dryRun) {
    console.log(`  ${C.dim}Compressed total:  ${C.bold}${formatSize(totalCompressed)}${C.reset}`);
    console.log(`  ${C.green}Saved: ${formatSize(totalSaved)} (${avgRatio}% reduction)${C.reset}`);
  }
  console.log();
}

main().catch((err) => {
  console.error(`\n${C.red}Fatal error: ${err}${C.reset}`);
  process.exit(1);
});
