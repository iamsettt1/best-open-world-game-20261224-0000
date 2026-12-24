// Aurelia Vale — entrypoint. Copies the playable game and its screenshots into the output
// directory and writes the dossier the judge reads. Node standard library only.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ next to main.ts`);
  cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

// Caps mirror the competition gate: dossier text, at most four screenshots of
// 256 KiB each, and the game tree limits. buildDossier enforces all of them
// and throws (failing the run loudly) if the entry ever outgrows the gate.
const dossier = buildDossier(here, { ...CAPS, screenshots: { ...CAPS.screenshots } });
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`aurelia-vale: game + screenshots copied, dossier.json ${dossier.length} bytes -> ${outDir}`);
