import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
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
	'/infocomm-club/': [500, 600],
	'/programmes/physical-computing-with-microbit/': [350, 450],
	'/programmes/microsoft-copilot/': [330, 400],
};

async function checkSearch(page, mobile) {
	const open = page.locator('.nav-search');
	const input = page.getByRole('searchbox', { name: 'Search courses' });
	const status = page.locator('#site-search-overlay [role="status"]');
	const tryAgain = page.getByRole('button', { name: 'Try again' });
	const results = page.locator('.search-result');
	const indexPath = '/programme-search-index.json';
	assert.ok(!(await page.requests()).some(r => r.url().endsWith(indexPath)), 'Search must load on first open');

	// Test reopening after a failure, then hold the next two responses until after typing.
	const drop = Promise.withResolvers();
	const retry = Promise.withResolvers();
	let requests = 0;
	await page.route(`**${indexPath}`, async route => {
		if (++requests <= 2) {
			if (requests === 2) await drop.promise;
			return route.abort('connectionreset');
		}
		await retry.promise;
		await route.fallback();
	});
	await open.click();
	await status.filter({ hasText: /couldn.t load/i }).waitFor();
	assert.ok(await tryAgain.isVisible(), 'Retry must be available without closing search');
	await page.keyboard.press('Escape');
	await page.locator('.nav-search:focus').waitFor();

	await open.click();
	assert.ok(await page.locator('#site-search-input:focus').isVisible(), 'Search must focus before the index arrives');
	await page.keyboard.press('Shift+Tab');
	assert.ok(await page.locator('.search-overlay__close:focus').isVisible(), 'Tab must stay in the loading dialog');
	await page.keyboard.press('Tab');
	await page.keyboard.type('  PyT');
	drop.resolve();
	await tryAgain.waitFor();
	if (mobile) await tryAgain.tap();
	else {
		await page.keyboard.press('Shift+Tab');
		assert.ok(await tryAgain.evaluate(button => button.matches(':focus')));
		await page.keyboard.press('Enter');
	}
	assert.equal(await input.inputValue(), '  PyT');
	assert.match(await status.innerText(), /loading/i);
	await page.keyboard.type('hon  ');
	retry.resolve();
	await results.first().waitFor();
	assert.equal(await input.inputValue(), '  PyThon  ');
	const index = JSON.parse(await readFile(`dist${indexPath}`, 'utf8'));
	const matches = index.filter(p => p.searchText.toLowerCase().includes('python')).slice(0, 12);
	const hrefs = await results.evaluateAll(links => links.map(a => a.getAttribute('href')));
	assert.deepEqual(hrefs, matches.map(p => `/programmes/${p.slug}/`));
	await input.fill('');
	assert.equal(await results.count(), 12);
	assert.equal(requests, 3);
}

async function checkPlayer(browser) {
	const page = await browser.newPage();
	const url = 'https://tinkercademy.com/microbit/';
	const embed = /^https:\/\/www\.youtube\.com\/embed\//;
	await page.route('**/*', route => {
		const { origin, pathname } = new URL(route.request().url());
		if (origin !== 'https://tinkercademy.com') return route.abort();
		return route.fulfill({ path: `dist${pathname}${pathname.endsWith('/') ? 'index.html' : ''}` });
	});
	await page.goto(url, { waitUntil: 'networkidle' });
	assert.ok(!(await page.requests()).some(r => embed.test(r.url())), 'Offscreen player loaded at startup');
	const player = page.locator('.mb-breakout__video iframe');
	const response = Promise.withResolvers();
	await page.route(embed, async route => {
		await response.promise;
		await route.fulfill({ contentType: 'text/html', body: '<button>Play</button>' });
	});
	const request = page.waitForRequest(embed);
	await player.scrollIntoViewIfNeeded();
	await request;
	// Tabbing into the player while it loads must not send focus back to the page.
	await page.locator('.mb-resources__list li:last-child a').focus();
	await page.keyboard.press('Tab');
	response.resolve();
	await player.contentFrame().getByRole('button', { name: 'Play' }).waitFor();
	await page.waitForFunction(() => document.activeElement === document.querySelector('.mb-breakout__video iframe'));
	await page.close();
}

const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
	await checkPlayer(browser);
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
			if (path === '/schools/') await checkSearch(page, mobile);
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
