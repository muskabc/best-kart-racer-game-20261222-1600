// Prism Peak Kart Rally — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus ES
// modules, everything drawn and synthesised in code, no network request).
// This program copies game/ and screenshots/ beside this file into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json with the vendored make.fun library, exactly as
// the kit requires. Running it twice writes the same bytes both times.
//
// Local check:  mkdir -p out-test && MAKEFUN_OUTPUT_DIR=out-test node main.ts
// Play locally: node serve.ts   (then open the printed address)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, screenshot count/size, and the
// game/ file-count and byte ceilings that share /output's own limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  const dossier = buildDossier(outputDir, caps);
  if (Buffer.byteLength(dossier, 'utf8') > DOSSIER_MAX_BYTES) {
    throw new Error('dossier.json exceeds the ' + DOSSIER_MAX_BYTES + ' byte cap');
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

try {
  copyEntryTree();
  writeDossier();
  console.log('Prism Peak Kart Rally: game/, screenshots/ and dossier.json written to ' + outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused: ' + err.message);
  } else {
    console.error(err);
  }
  process.exitCode = 1;
}
