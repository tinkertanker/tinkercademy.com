import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { chromium } from 'playwright-core';

// Decimal KB of built files requested before scrolling, without HTTP compression.
// Keep time out of the gate: shared CI machines vary in CPU and network speed.
const budgets = {
	'/': [650, 950],
	'/schools/': [550, 975],
	'/professionals/': [475, 775],
	'/individuals/': [500, 825],
	'/courses-all/': [600, 1175],
	// Has symbols that Rubik lacks, which must not download its extended font.
	'/infocomm-club/': [425, 600],
	'/programmes/physical-computing-with-microbit/': [350, 450],
	'/programmes/microsoft-copilot/': [330, 400],
};

const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
	for (const [path, limits] of Object.entries(budgets)) {
		for (const mobile of [true, false]) {
			const page = await browser.newPage({
				viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
				deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile,
			});
			const errors = [];
			let bytes = 0;
			let fontBytes = 0;
			page.on('pageerror', error => errors.push(error.message));
			// Intercept everything, including analytics. Never contact the live site.
			await page.route('**/*', async route => {
				const { origin, pathname } = new URL(route.request().url());
				if (origin !== 'https://tinkercademy.com') return route.abort();
				const file = `dist${pathname}${pathname.endsWith('/') ? 'index.html' : ''}`;
				const { size } = await stat(file);
				bytes += size;
				const type = route.request().resourceType();
				if (type === 'font') fontBytes += size;
				if (type === 'image' && size > 200_000) errors.push(`${pathname}: ${size} bytes exceeds 200 KB`);
				await route.fulfill({ path: file });
			});
			await page.goto(`https://tinkercademy.com${path}`, { waitUntil: 'networkidle' });
			assert.ok(await page.locator('h1').first().isVisible(), path);
			// Check even the logos beyond Chrome's lazy-load distance.
			const logos = await page.locator('img[src^="/images/partners/"]').evaluateAll(images =>
				images.map(image => new URL(image.src).pathname));
			for (const logo of new Set(logos)) {
				const { size } = await stat(`dist${logo}`);
				if (size > 125_000) errors.push(`${logo}: ${size} bytes exceeds 125 KB`);
			}
			const limit = limits[mobile ? 0 : 1];
			console.log(`${path} ${mobile ? 'mobile' : 'desktop'}: ${Math.ceil(bytes / 1000)} / ${limit} KB, fonts ${Math.ceil(fontBytes / 1000)} KB`);
			if (fontBytes > 90_000) errors.push('Fonts exceed 90 KB');
			if (bytes > limit * 1000) errors.push(`Page exceeds ${limit} KB`);
			if (errors.length) {
				console.error(errors.join('\n'));
				process.exitCode = 1;
			}
			await page.close();
		}
	}
} finally {
	await browser.close();
}
