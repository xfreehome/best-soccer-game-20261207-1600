// Kampung Kickoff — hand-in script for the make.fun best-soccer-game bounty.
//
// What this file does, in one paragraph: it takes the finished game that lives
// next to it (the static files under game/ plus the four match screenshots
// under screenshots/) and stages a copy of both into the hand-in folder,
// then asks the vendored make.fun library to summarise that staged copy as
// dossier.json, the file the judges read. It runs on plain Node 22 with the
// standard library only: no build step, no install, no network.
//
// Run it from this directory with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Leave MAKEFUN_OUTPUT_DIR unset and it writes to /output, the folder the
// grader's container provides. To play the game itself, run `node serve.ts`
// and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The game this entry hands in, and how many screenshots the entry carries.
// The first screenshot by name is the cover the judges see first.
const GAME_TITLE = 'Kampung Kickoff';
const SHOT_COUNT = 4;
const SHOT_SUFFIXES = new Set(['.png', '.jpg', '.jpeg']);

// The scorer's caps, from the bounty gate: the text budget shapes the dossier
// bytes, while the rest only refuse an entry the scorer would refuse — more
// than four screenshots or one over 256 KiB, more than 993 entries or 48 MiB
// inside game/, or a game path longer than 1000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** Stop the hand-in with one clear line on stderr and a non-zero exit. */
function abort(why: string): never {
  console.error(`[${GAME_TITLE}] hand-in gagal: ${why}`);
  process.exit(1);
}

/** The screenshot files in a folder, by name — only PNG/JPEG count. */
function listShots(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => SHOT_SUFFIXES.has(extname(name).toLowerCase()))
    .sort();
}

/** Copy one directory tree, creating the destination first. */
function stageTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function handIn(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const shotsDir = join(repoRoot, 'screenshots');
  const gameDir = join(repoRoot, 'game');
  const target = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  console.log(`[${GAME_TITLE}] menyiapkan hand-in ke ${target} ...`);

  const shots = listShots(shotsDir);
  if (shots.length !== SHOT_COUNT) {
    abort(
      `butuh ${SHOT_COUNT} screenshot di screenshots/, ketemu ${shots.length}` +
        (shots.length > 0 ? ` (${shots.join(', ')})` : ' (folder kosong / tidak ada)'),
    );
  }

  mkdirSync(target, { recursive: true });
  stageTree(gameDir, join(target, 'game'));
  stageTree(shotsDir, join(target, 'screenshots'));
  console.log(`[${GAME_TITLE}] game + ${shots.length} screenshot tersalin.`);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(target, DOSSIER_CAPS);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    abort(`dossier ditolak: ${detail}`);
  }
  writeFileSync(join(target, 'dossier.json'), dossier);
  console.log(`[${GAME_TITLE}] dossier.json ditulis (${dossier.length} byte). Selesai.`);
}

handIn();
