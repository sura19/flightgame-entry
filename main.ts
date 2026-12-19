// Arunika Post — entry program for make.fun's best flight game bounty (Node 22, stdlib only).
//
// The game itself is the static, offline site in game/ (index.html plus ES modules, no network,
// keyboard and mouse). This program hands it in: it copies game/ and screenshots/ from beside
// this file into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, under the scorer's caps.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB, at most 993 entries under game/ totalling
// 48 MiB with paths under 1000 bytes, and 160 KiB of source text in the dossier outline.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`main.ts: ${name}/ is missing beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');

// A short hand-in summary for the local check: what was copied, and that the screenshot
// set is the 3-or-4 real renders the bounty asks for, each inside the 256 KiB cap.
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
for (const name of shots) {
  const bytes = statSync(join(out, 'screenshots', name)).size;
  console.log(`main.ts: screenshot ${name} (${bytes} bytes)`);
}
if (shots.length < 3 || shots.length > caps.screenshots.max) {
  console.error(`main.ts: expected 3 or 4 screenshots, found ${shots.length}`);
  process.exitCode = 1;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: game/ + ${shots.length} screenshots copied, dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused (${err.limit ?? 'rule'}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
