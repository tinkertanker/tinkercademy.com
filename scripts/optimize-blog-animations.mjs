// Offline only: nice -n 5 node scripts/optimize-blog-animations.mjs (FFmpeg 7.1 with libaom).
// Commit the derivatives, not changes to the imported media or its manifest.
import { execFileSync } from 'node:child_process';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import media from '../docs/migrations/medium/media-manifest.json' with { type: 'json' };

const root = fileURLToPath(new URL('../public', import.meta.url));
const output = `${root}/images/blog-animations`;
await mkdir(output, { recursive: true });

for (const { animated, bytes, localPath, sha256, frames } of media.assets) {
	if (!animated || !localPath.endsWith('.gif') || bytes <= 10_000_000) continue;
	const input = `${root}${localPath}`;
	if ((await sharp(input).metadata()).loop !== 0) continue;

	// A GIF can declare a transparent palette even when every composited frame is opaque.
	const args = ['-v', 'error', '-threads', '1', '-filter_threads', '1', '-i', input];
	const alpha = execFileSync('ffmpeg', [
		...args, '-vf', 'alphaextract,signalstats,metadata=print:key=lavfi.signalstats.YMIN:file=-', '-f', 'null', '-',
	], { encoding: 'utf8' });
	if (alpha.match(/^lavfi\.signalstats\.YMIN=255$/gm)?.length !== frames) continue;

	const target = `${output}/${sha256}.avif`;
	const temporary = `${target}.tmp`;
	try {
		// Match GIF's centisecond clock, including frames with variable delays.
		execFileSync('ffmpeg', [
			...args, '-y', '-an', '-c:v', 'libaom-av1', '-threads', '1', '-b:v', '0', '-crf', '28', '-cpu-used', '6',
			'-fps_mode', 'passthrough', '-enc_time_base', '1:100', '-pix_fmt', 'yuv420p', '-loop', '0', '-f', 'avif', temporary,
		], { stdio: 'inherit' });
		const { size } = await stat(temporary);
		if (size >= bytes / 2) continue;
		await rename(temporary, target);
		console.log(`${localPath}: ${bytes} → ${size} bytes`);
	} finally {
		await rm(temporary, { force: true });
	}
}
