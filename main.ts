// SULUH — Lanterns of the Ninth Reef (Node 22, standard library only).
//
// The game itself is the static site under game/: index.html plus ES modules,
// no build step, no network request, every sound synthesized in the browser.
// This program hands the entry in: it copies game/ and screenshots/ beside
// itself into /output (MAKEFUN_OUTPUT_DIR stands in outside the grader) and
// writes /output/dossier.json with the kit's buildDossier, then prints a
// one-line summary of what was handed in so a local run is easy to eyeball.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   python3 -m http.server 8080 --directory game   # then open localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function treeBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    total += entry.isDirectory() ? treeBytes(path) : statSync(path).size;
  }
  return total;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const shotCount = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n)).length
  : 0;
if (shotCount < 3 || shotCount > 4) {
  console.error(`main.ts: screenshots/ holds ${shotCount} images; the bounty wants 3 or 4.`);
  process.exit(1);
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  const kb = (n: number) => `${(n / 1024).toFixed(1)} KiB`;
  console.log(
    `SULUH handed in: game ${kb(treeBytes(join(out, 'game')))}, ` +
    `${shots.length} screenshots (${shots.join(', ')}), dossier ${kb(Buffer.byteLength(dossier))}.`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
