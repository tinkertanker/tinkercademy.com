// Fails when banner art (the transparent foreground illustration or stamp
// from BannerLayers.astro) covers hero text or controls at any viewport.
// Run after a build: `pnpm run check:banner-overlap [/path/ ...]`.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const DIST = 'dist';
// Art pixels at or above this opacity count as covering text.
const MIN_ALPHA = 48;

// Named devices, then a width sweep so layouts between devices are covered too.
const devices = [
	[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932], // phones
	[568, 320], [667, 375], [740, 360], [844, 390], [915, 412], [932, 430], // phones, landscape
	[540, 720], [720, 540], [673, 841], [841, 673], [870, 600], [1114, 705], // foldables
	[768, 1024], [1024, 768], [820, 1180], [1180, 820], [834, 1194], [1194, 834], [1024, 1366], [1366, 1024], // tablets
	[1280, 720], [1280, 800], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440], // desktops
];
const sweep = [];
for (let width = 320; width <= 1600; width += 10) {
	sweep.push([width, Math.max(320, Math.round(width * 0.56))]);
	if (width <= 1100) sweep.push([width, Math.round(width * 1.5)]);
}
const viewports = [...devices, ...sweep];

async function bannerPages(dir = DIST) {
	const pages = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) pages.push(...await bannerPages(path));
		else if (entry.name === 'index.html' && (await readFile(path, 'utf8')).includes('banner-layers__')) {
			pages.push(`/${path.slice(DIST.length + 1, -'index.html'.length)}`);
		}
	}
	return pages.sort();
}

// Runs in the page. Returns each piece of hero text that opaque art pixels cover.
async function findOverlaps(minAlpha) {
	const masks = (window.__bannerMasks ??= new Map());
	const mask = (image) => {
		if (!masks.has(image.currentSrc)) {
			const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
			const context = canvas.getContext('2d', { willReadFrequently: true });
			context.drawImage(image, 0, 0);
			masks.set(image.currentSrc, context.getImageData(0, 0, canvas.width, canvas.height));
		}
		return masks.get(image.currentSrc);
	};
	const intersect = (a, b) => {
		const left = Math.max(a.left, b.left), top = Math.max(a.top, b.top);
		const right = Math.min(a.right, b.right), bottom = Math.min(a.bottom, b.bottom);
		return right > left && bottom > top ? { left, top, right, bottom } : null;
	};
	const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
	const overlaps = [];
	for (const banner of document.querySelectorAll('.banner-layers')) {
		const hero = banner.closest('section') ?? banner.parentElement;
		const clip = intersect(banner.getBoundingClientRect(), hero.getBoundingClientRect());
		if (!clip) continue;

		// Text line boxes, plus the boxes of links and buttons (pills have borders).
		const targets = [];
		const walker = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const node = walker.currentNode;
			if (!node.textContent.trim() || banner.contains(node) || !visible(node.parentElement)) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			for (const rect of range.getClientRects()) {
				targets.push({ label: node.textContent.trim().slice(0, 40), rect });
			}
		}
		for (const control of hero.querySelectorAll('a, button, input, select, textarea')) {
			if (banner.contains(control) || !visible(control)) continue;
			targets.push({ label: `<${control.localName}> ${control.textContent.trim().slice(0, 30)}`, rect: control.getBoundingClientRect() });
		}

		for (const image of banner.querySelectorAll('img.banner-layers__foreground, img.banner-layers__stamp')) {
			if (!visible(image)) continue;
			// Resizing can switch srcset candidates, which rejects a decode in flight.
			for (let attempt = 1; ; attempt++) {
				try {
					await image.decode();
					break;
				} catch (error) {
					if (attempt === 5) throw error;
					await new Promise((resolve) => setTimeout(resolve, 100));
				}
			}
			const { data, width: naturalWidth, height: naturalHeight } = mask(image);
			// Where the drawn image sits inside its box (object-fit and object-position).
			const box = image.getBoundingClientRect();
			const style = getComputedStyle(image);
			let scaleX = box.width / naturalWidth, scaleY = box.height / naturalHeight;
			if (style.objectFit === 'contain') scaleX = scaleY = Math.min(scaleX, scaleY);
			if (style.objectFit === 'cover') scaleX = scaleY = Math.max(scaleX, scaleY);
			if (style.objectFit === 'none') scaleX = scaleY = 1;
			const [posX, posY] = style.objectPosition.split(' ').map((value) => parseFloat(value) / 100);
			const drawn = {
				left: box.left + (box.width - naturalWidth * scaleX) * posX,
				top: box.top + (box.height - naturalHeight * scaleY) * posY,
			};
			drawn.right = drawn.left + naturalWidth * scaleX;
			drawn.bottom = drawn.top + naturalHeight * scaleY;
			const art = intersect(drawn, clip);
			if (!art) continue;

			for (const { label, rect } of targets) {
				const area = intersect(art, rect);
				if (!area) continue;
				let covered = 0;
				for (let y = Math.floor(area.top) + 0.5; y < area.bottom; y += 1) {
					for (let x = Math.floor(area.left) + 0.5; x < area.right; x += 1) {
						if (x < area.left || y < area.top) continue;
						const px = Math.min(naturalWidth - 1, Math.floor((x - drawn.left) / scaleX));
						const py = Math.min(naturalHeight - 1, Math.floor((y - drawn.top) / scaleY));
						if (data[(py * naturalWidth + px) * 4 + 3] >= minAlpha) covered++;
					}
				}
				if (covered) overlaps.push({ art: image.className.replace('banner-layers__', ''), label, covered });
			}
		}
	}
	return overlaps;
}

const paths = process.argv.slice(2).length ? process.argv.slice(2) : await bannerPages();
const browser = await chromium.launch({ executablePath: process.env.CHROME });
let failures = 0;
try {
	const context = await browser.newContext({ viewport: { width: viewports[0][0], height: viewports[0][1] } });
	// Serve the build and never contact the live site.
	await context.route('**/*', async (route) => {
		const { origin, pathname } = new URL(route.request().url());
		if (origin !== 'https://tinkercademy.com') return route.abort();
		const file = `${DIST}${decodeURIComponent(pathname)}${pathname.endsWith('/') ? 'index.html' : ''}`;
		await route.fulfill({ path: file }).catch(() => route.fulfill({ status: 404 }));
	});
	const page = await context.newPage();
	for (const path of paths) {
		await page.setViewportSize({ width: viewports[0][0], height: viewports[0][1] });
		const response = await page.goto(`https://tinkercademy.com${path}`, { waitUntil: 'networkidle' });
		// A missing page or one without banner art would otherwise pass trivially.
		if (!response?.ok() || !(await page.locator('.banner-layers').count())) {
			failures++;
			console.error(`FAIL ${path}: ${response?.ok() ? 'no banner art on this page' : `HTTP ${response?.status()}`}`);
			continue;
		}
		await page.evaluate(() => document.fonts.ready);
		const bad = [];
		for (const [width, height] of viewports) {
			await page.setViewportSize({ width, height });
			const overlaps = await page.evaluate(findOverlaps, MIN_ALPHA);
			if (overlaps.length) bad.push({ width, height, overlaps });
		}
		if (!bad.length) {
			console.log(`ok   ${path}`);
			continue;
		}
		failures++;
		console.error(`FAIL ${path}: banner art covers text at ${bad.length} of ${viewports.length} viewports`);
		for (const { width, height, overlaps } of bad) {
			const detail = overlaps.map(({ art, label, covered }) => `${art} over "${label}" (${covered} px)`).join('; ');
			console.error(`     ${width}x${height}: ${detail}`);
		}
	}
} finally {
	await browser.close();
}
if (failures) {
	console.error(`\n${failures} of ${paths.length} pages failed the banner overlap check.`);
	process.exitCode = 1;
} else {
	console.log(`\nNo banner art covers text on ${paths.length} pages at ${viewports.length} viewports.`);
}
