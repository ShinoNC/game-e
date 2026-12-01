// MIDNIGHT SLURP — entry program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands the entry in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game kit's main.ts ----

function refusalReport(root: string, rootName: string, caps: DossierCaps, first: DossierError): string {
  const lines: string[] = ['dossier refusals (the first is the one buildDossier raised):', '  ' + first.message];
  const gameDir = join(root, rootName);
  const shotsDir = join(root, 'screenshots');
  const count = countTree(gameDir);
  if (count.files > caps.game_max_files) lines.push(`  dossier cap: ${rootName}/ holds ${count.files} files and directories, over ${caps.game_max_files}`);
  if (count.bytes > caps.game_max_bytes) lines.push(`  dossier cap: ${rootName}/ holds ${count.bytes} bytes, over ${caps.game_max_bytes}`);
  for (const p of count.longPaths) lines.push(`  dossier cap: ${rootName}/${p} is over ${caps.game_path_max_bytes} UTF-8 bytes`);
  const indexPath = join(gameDir, 'index.html');
  if (existsSync(indexPath)) {
    const st = lstatSync(indexPath);
    if (st.size > INDEX_HTML_MAX_BYTES) lines.push(`  dossier cap: ${rootName}/index.html is ${st.size} bytes, over ${INDEX_HTML_MAX_BYTES}`);
  } else {
    lines.push(`  dossier: ${rootName}/index.html is missing`);
  }
  if (existsSync(shotsDir)) {
    const names = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (names.length > caps.screenshots.max) lines.push(`  dossier cap: screenshots/ holds ${names.length} images, over ${caps.screenshots.max}`);
    for (const n of names) {
      const st = lstatSync(join(shotsDir, n));
      if (st.size > caps.screenshots.max_bytes) lines.push(`  dossier cap: screenshots/${n} is ${st.size} bytes, over ${caps.screenshots.max_bytes}`);
    }
  }
  const dossierPath = join(root, 'dossier.json');
  if (existsSync(dossierPath)) {
    const st = lstatSync(dossierPath);
    if (st.size > DOSSIER_MAX_BYTES) lines.push(`  dossier cap: dossier.json is ${st.size} bytes, over ${DOSSIER_MAX_BYTES}`);
  }
  return lines.join('\n');
}

function countTree(dir: string): { files: number; bytes: number; longPaths: string[] } {
  let files = 0;
  let bytes = 0;
  const longPaths: string[] = [];
  const walk = (d: string, rel: string): void => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const r = rel ? rel + '/' + name : name;
      const st = lstatSync(p);
      files += 1;
      if (Buffer.byteLength(r, 'utf8') > GAME_PATH_MAX_BYTES) longPaths.push(r);
      if (st.isDirectory()) walk(p, r);
      else bytes += st.size;
    }
  };
  if (existsSync(dir)) walk(dir, '');
  return { files, bytes, longPaths };
}
