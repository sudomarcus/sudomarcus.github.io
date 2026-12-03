#!/usr/bin/env node
// Turns a screenshot into the files the gallery needs: a 16:9 centre crop,
// saved as AVIF at up to three widths plus one JPEG fallback for old browsers.
//
//   node tools/optimize-images.mjs <source image> <name>
//
// Writes img/<name>-720.avif, img/<name>-1080.avif, img/<name>-1440.avif and
// img/<name>.jpg, then prints the <picture> block to paste into index.html.
// Needs ffmpeg and ffprobe on your PATH. The site itself has no build step.

import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTHS = [720, 1080, 1440];
// Larger files are shown on denser screens, where compression is harder to see.
const AVIF_CRF = { 720: 24, 1080: 26, 1440: 28 };
// Must match the other slides in index.html. The middle rule makes 3x phones
// take the 720px file: same look at phone size, half the download.
const SIZES = '(min-width: 760px) 720px, (min-resolution: 2.5dppx) 55vw, calc(100vw - 40px)';

const [source, name] = process.argv.slice(2);
if (!source || !/^[a-z0-9-]+$/.test(name ?? '')) {
	console.error('Usage: node tools/optimize-images.mjs <source image> <name>');
	console.error('<name> may use lowercase letters, digits and dashes, e.g. "bunker".');
	process.exit(1);
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'img');
mkdirSync(outDir, { recursive: true });

function run(command, args) {
	const result = spawnSync(command, args, { encoding: 'utf8' });
	if (result.error) throw new Error(`Could not run ${command}: ${result.error.message}`);
	return result;
}

const probe = run('ffprobe', [
	'-v', 'error', '-select_streams', 'v:0',
	'-show_entries', 'stream=width,height', '-of', 'csv=p=0', source
]);
const [srcW, srcH] = probe.stdout.trim().split(',').map(Number);
if (!srcW || !srcH) {
	console.error(`Could not read ${source}:\n${probe.stderr}`);
	process.exit(1);
}

// Largest 16:9 area that fits inside the source, centred.
const even = (n) => Math.floor(n / 2) * 2;
const cropW = even(Math.min(srcW, (srcH * 16) / 9));
const cropH = even(Math.min(srcH, (srcW * 9) / 16));

// Never upscale: keep the standard widths the source can fill, and if it is
// smaller than the largest one, finish with its own width instead.
const widths = WIDTHS.filter((w) => w <= cropW);
if (cropW < WIDTHS.at(-1) && !widths.includes(cropW)) widths.push(cropW);

const heightFor = (w) => Math.round((w * 9) / 16);
// Both formats store full-range BT.601 YUV, which is what JPEG screenshots
// already are. Having ffmpeg's scaler convert to BT.709 instead came out
// visibly darker in testing, so the AVIF keeps BT.601 and says so in its tags.
const resize = (w) =>
	`crop=${cropW}:${cropH},` +
	`scale=${w}:${heightFor(w)}:flags=lanczos:out_color_matrix=bt601:out_range=pc,format=yuv420p,`;
const AVIF_TAGS = 'setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=smpte170m:range=pc';
const JPEG_TAGS = 'setparams=range=pc';

let lastError = '';
function encode(args, file) {
	const result = run('ffmpeg', ['-v', 'error', '-y', '-i', source, ...args, '-frames:v', '1', file]);
	if (result.status !== 0) lastError = result.stderr.trim();
	return result.status === 0;
}

const written = [];
for (const w of widths) {
	const file = join(outDir, `${name}-${w}.avif`);
	const crf = String(AVIF_CRF[w] ?? 24);
	const base = [
		'-vf', resize(w) + AVIF_TAGS,
		'-c:v', 'libaom-av1', '-still-picture', '1', '-crf', crf, '-cpu-used', '3'
	];
	// "tune=iq" is libaom's still-image mode; older ffmpeg builds don't have it.
	if (!encode([...base, '-aom-params', 'tune=iq'], file) && !encode(base, file)) {
		console.error(`ffmpeg could not write ${file}:\n${lastError}`);
		process.exit(1);
	}
	written.push(file);
}

const jpgW = widths.filter((w) => w <= 1080).at(-1) ?? widths[0];
const jpgH = heightFor(jpgW);
const jpg = join(outDir, `${name}.jpg`);
if (!encode(['-vf', resize(jpgW) + JPEG_TAGS, '-q:v', '5', '-huffman', 'optimal'], jpg)) {
	console.error(`ffmpeg could not write ${jpg}:\n${lastError}`);
	process.exit(1);
}
written.push(jpg);

for (const file of written) {
	console.log(`${(statSync(file).size / 1024).toFixed(1).padStart(7)} KB  ${file}`);
}

const srcset = widths.map((w) => `img/${name}-${w}.avif ${w}w`).join(', ');
console.log(`
Paste this into the gallery in index.html, wherever it belongs in the order:

<picture>
	<source type="image/avif" sizes="${SIZES}" srcset="${srcset}">
	<img src="img/${name}.jpg" width="${jpgW}" height="${jpgH}" alt="DESCRIBE THE SCREENSHOT" loading="lazy" decoding="async">
</picture>`);
