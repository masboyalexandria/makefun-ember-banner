// Ember Banner — Ashes of the Vale: hand-in program.
// Verifies the entry (game page, screenshots, no network references, vendored
// dossier library), copies game/ and screenshots/ into the output directory,
// writes dossier.json with the vendored buildDossier, then reads the result
// back and checks it parses and counts the same screenshots it shipped.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const MAX_SHOT_BYTES = 256 * 1024;

const problems: string[] = [];

function check(condition: boolean, message: string): void {
  if (!condition) problems.push(message);
}

// --- verify the entry before copying anything -------------------------------
const indexHtml = join(root, 'game', 'index.html');
check(existsSync(indexHtml), 'game/index.html is missing');

const vendorFile = join(root, 'vendor', 'makefun-game.ts');
check(existsSync(vendorFile), 'vendor/makefun-game.ts is missing');

const shotsDir = join(root, 'screenshots');
const shotNames = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
  : [];
check(
  shotNames.length >= 3 && shotNames.length <= 4,
  `screenshots/ must hold 3-4 images, found ${shotNames.length}`,
);
// Read a JPEG's frame size from its SOF marker so a wrong-sized render is
// caught here instead of at the scorer. Returns null for non-JPEG input.
function jpegSize(path: string): { width: number; height: number } | null {
  const buf = readFileSync(path);
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

const shotSizes: string[] = [];
for (const name of shotNames) {
  const bytes = statSync(join(shotsDir, name)).size;
  check(bytes <= MAX_SHOT_BYTES, `screenshots/${name} is ${bytes} bytes (max ${MAX_SHOT_BYTES})`);
  check(bytes > 0, `screenshots/${name} is empty`);
  const size = jpegSize(join(shotsDir, name));
  if (size) {
    shotSizes.push(`${name} ${size.width}x${size.height}`);
    check(
      size.width === 1280 && size.height === 800,
      `screenshots/${name} is ${size.width}x${size.height}, expected 1280x800`,
    );
  }
}

// The game must play offline: no http/https references anywhere in its sources.
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

const gameFiles = existsSync(join(root, 'game')) ? walk(join(root, 'game')) : [];
check(gameFiles.length > 0, 'game/ holds no files');
for (const file of gameFiles) {
  if (!/\.(html|js|mjs|css|json)$/i.test(file)) continue;
  const source = readFileSync(file, 'utf8');
  check(
    !/https?:\/\//i.test(source),
    `${relative(root, file)} references the network (http/https) — the game must be offline`,
  );
}

if (problems.length > 0) {
  console.error('main.ts: entry verification failed:');
  for (const problem of problems) console.error('  - ' + problem);
  process.exit(1);
}

// --- copy game/ and screenshots/ into the output ----------------------------
function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) copied += copyTree(src, dst);
    else if (entry.isFile()) {
      copyFileSync(src, dst);
      copied += 1;
    }
  }
  return copied;
}

mkdirSync(outputDir, { recursive: true });
const gameCopied = copyTree(join(root, 'game'), join(outputDir, 'game'));
const shotsCopied = copyTree(shotsDir, join(outputDir, 'screenshots'));

// --- write the dossier with the vendored library ----------------------------
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: MAX_SHOT_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

// --- read the output back and verify it -------------------------------------
const written = readFileSync(join(outputDir, 'dossier.json'), 'utf8');
const parsed = JSON.parse(written);
check(parsed && typeof parsed === 'object', 'dossier.json did not parse as an object');
check(existsSync(join(outputDir, 'game', 'index.html')), 'output game/index.html is missing');
const outShots = readdirSync(join(outputDir, 'screenshots'))
  .filter((name) => /\.(png|jpe?g)$/i.test(name))
  .sort();
check(
  outShots.length === shotNames.length,
  `output holds ${outShots.length} screenshots, expected ${shotNames.length}`,
);
check(
  JSON.stringify(outShots) === JSON.stringify(shotNames),
  'output screenshot names differ from screenshots/',
);
check(
  Buffer.from(written, 'utf8').equals(Buffer.from(dossier)),
  'dossier.json on disk differs from what buildDossier returned',
);

if (problems.length > 0) {
  console.error('main.ts: output verification failed:');
  for (const problem of problems) console.error('  - ' + problem);
  process.exit(1);
}

console.log('Ember Banner — Ashes of the Vale: hand-in ready');
console.log(`  game files copied:      ${gameCopied}`);
console.log(`  screenshots copied:     ${shotsCopied} (${shotNames.join(', ')})`);
if (shotSizes.length) console.log(`  screenshot dimensions:  ${shotSizes.join('; ')}`);
console.log(`  dossier.json:           ${Buffer.byteLength(written, 'utf8')} bytes, parses cleanly`);
console.log(`  output directory:       ${outputDir}`);
