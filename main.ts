// Flipside Isles' hand-in (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser opens offline (index.html and its ES modules, with
// three.js vendored as game/vendor/three.min.js). This program copies game/ and screenshots/ beside
// it to /output and writes /output/dossier.json, the summary the judge reads, with the kit's
// vendored makefun-game.ts.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const game = join(here, 'game');
const screenshots = join(here, 'screenshots');
const indexHtml = join(game, 'index.html');

// A missing game page is a broken checkout, not a partial entry: stop before writing an output
// folder the gate would read as an empty game.
if (!existsSync(indexHtml)) {
  throw new Error(`Flipside Isles: ${indexHtml} is missing; game/ must sit beside main.ts.`);
}

mkdirSync(out, { recursive: true });
cpSync(game, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(screenshots)) cpSync(screenshots, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps shape the dossier bytes, and the rest keep this program from writing an
// entry the scorer would refuse: at most 4 screenshots of 256 KiB, 993 files of 48 MiB in game/,
// every path under 1,000 bytes (game/ shares /output's 1,000-entry cap with screenshots/ and the
// dossier).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
