// Token Radar's entrypoint (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), prices every
// pre-token protocol with the model in lib/model.ts, writes the ranked board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ into /output. Last of all it writes
// /output/dossier.json — the summary the judge actually reads — with the vendored make.fun library.
//
// The dashboard is three static files with no framework and no network: dashboard/index.html,
// dashboard/app.css and dashboard/app.js read /output/data.js, which this program writes from the same
// board it wrote to board.json. Both come out of one build, so the page cannot show a number the board
// does not carry.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
//
// The program is deterministic on purpose: the competition runs it twice and both runs must write the
// same bytes. Nothing here reads a clock, a locale, a random seed or the network.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps, out of reference/gate.json: the text cap shapes the dossier's bytes. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };

/** A screenshot's filename: the gate accepts letters, digits and . _ -, one to 128 characters. */
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** The board must hand in at least this many screenshots: the board, a detail view, a filtered view. */
const MIN_SCREENSHOTS = 3;

/**
 * --name <value> out of the arguments, or the fallback. Two spellings are accepted because both are
 * natural at a shell: `--name value` and `--name=value`.
 */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (withEquals === undefined) return fallback;
  return withEquals.slice(name.length + 3);
}

/** Where the sealed input lives: a directory's snapshot.json, or a file named outright. */
function sealedInput(): string {
  const given = arg('input', '/input');
  return given.endsWith('.json') ? given : join(given, 'snapshot.json');
}

/** Copy one directory's regular files into `to`, skipping dotfiles, and return the names copied. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const source = sealedInput();
if (!existsSync(source)) {
  process.stderr.write(
    `token radar: no snapshot at ${source}\n` +
      `  pass --input <snapshot.json|directory>, or mount the sealed input at /input\n`,
  );
  process.exit(2);
}

const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const snapshot = parseSnapshot(readFileSync(source, 'utf8'));
const { board, radar } = buildRadar(snapshot);

// The model checks its own board against the gate's rules before anything is written, so a local run
// fails loudly here instead of handing in an entry the scorer silently drops.
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate would refuse: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < MIN_SCREENSHOTS) {
  process.stderr.write(
    `token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}; ` +
      `hand in ${MIN_SCREENSHOTS}: the board, a detail view and a filtered view\n`,
  );
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last because the scorer rebuilds it from this /output and compares the bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: DASHBOARD_CAPS }),
);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
    `${board.length} rows ranked (${radar.early_size} beyond the watchlist, ${radar.live_size} live set aside)\n` +
    `token radar: the model is ${radar.model_version}, priced off ${radar.launch_count} already-trading peers; ` +
    `market median multiple ${radar.market_median_multiple}x\n` +
    `token radar: wrote board.json, data.js, dashboard/ (${readdirSync(join(out, 'dashboard')).length} files), ` +
    `screenshots/ (${shots.length}) and dossier.json into ${out}\n`,
);
