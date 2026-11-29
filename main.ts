// main.ts — Ember Clash's hand-in program (Node 22, standard library only).
//
// What it does, in plain terms: it takes the game/ folder and the screenshots/ folder
// from this repository, copies them into the output directory the grader provides
// (or MAKEFUN_OUTPUT_DIR when run locally), and writes dossier.json there — the
// summary the judge reads — using the kit's vendored buildDossier library, which is
// never modified. It runs the same way twice and writes the same bytes twice.
//
// Run it locally like this:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// then check out/ holds game/, screenshots/ and dossier.json.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses exactly what the gate would refuse:
// at most 4 screenshots, each at most 256 KiB; game/ at most 993 entries and 48 MiB;
// the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function isPlainFileOrDir(path: string): boolean {
  const st = lstatSync(path);
  return st.isFile() || st.isDirectory();
}

// Copy a tree of plain files and directories only — no symlinks, no special files —
// because the gate refuses anything else under game/ and screenshots/.
function copyPlainTree(src: string, dest: string, label: string): void {
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (!isPlainFileOrDir(from)) fail(`${label}/${entry.name} is not a plain file or directory`);
    if (entry.isDirectory()) {
      mkdirSync(to, { recursive: true });
      copyPlainTree(from, to, `${label}/${entry.name}`);
    } else {
      const data = readFileSync(from);
      writeFileSync(to, data);
    }
  }
}

function main(): void {
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSrc, 'index.html'))) fail('game/index.html is missing — there is no game to hand in');
  if (!existsSync(shotsSrc)) fail('screenshots/ is missing — the entry needs 3 or 4 screenshots');

  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'game'), { recursive: true });
  copyPlainTree(gameSrc, join(outDir, 'game'), 'game');
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  copyPlainTree(shotsSrc, join(outDir, 'screenshots'), 'screenshots');

  // Count what was copied, so the log line below tells the truth.
  const gameFiles = countFiles(join(outDir, 'game'));
  const shotNames = readdirSync(join(outDir, 'screenshots'))
    .filter((n) => !n.startsWith('.') && statSync(join(outDir, 'screenshots', n)).isFile())
    .sort();

  let dossier: string;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      fail(`no dossier.json written: buildDossier refuses this entry — ${err.message}`);
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(
    `main.ts: handed in ${gameFiles} game files, ${shotNames.length} screenshots (${shotNames.join(', ')}), dossier.json ${dossier.length} bytes`,
  );
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

main();
