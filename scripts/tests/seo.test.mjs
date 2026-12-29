import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import test from 'node:test';
import { load } from 'cheerio';
import sharp from 'sharp';
import { parse } from 'yaml';

const read = (path) => readFile(new URL(`../../dist/${path}`, import.meta.url), 'utf8');
const schemas = ($) => $('script[type="application/ld+json"]').toArray().map((el) => JSON.parse($(el).text()));

test('corporate examples use the applicable workshop rates for 15 people', async () => {
	const $ = load(await read('professionals/index.html'));
	const examples = $('.comparison tbody tr').toArray().map((row) => $(row).find('td').toArray().map((cell) => $(cell).text()));
	assert.deepEqual(examples, [
		['½ day', 'Flat fee', '$3,500'],
		['1 day', 'Flat fee', '$6,000'],
		['2 days', '$1,120 per person', '$16,800'],
		['3 days', '$1,380 per person', '$20,700'],
		['2 days', '$750 per person', '$11,250'],
		['2 days', '$1,780 per person', '$26,700'],
	]);
	const [agent, workflows, vibe, engineering] = await Promise.all(
		$('.comparison tbody a').toArray().map((link) => read(`${$(link).attr('href').slice(1)}index.md`)),
	);
	assert.match(agent, /\| \*\*½ day\*\* \| \*\*1 day\*\* \|/);
	assert.ok(agent.includes('| Up to 25 | $3,500 | $6,000 |'));
	assert.ok(workflows.includes('| 2 days | $1,120 |'));
	assert.ok(workflows.includes('| 3 days | $1,380 |'));
	assert.ok(vibe.includes('Duration: 2 days'));
	assert.ok(vibe.includes('| 12 to 15 | $750 |'));
	assert.ok(vibe.includes('| 16 or more | $650 |'));
	assert.ok(engineering.includes('Duration: 2 days'));
	assert.ok(engineering.includes('$1,780 per participant (minimum 10 to start)'));
});

test('search titles preserve authored topics instead of clipping them to a character ceiling', async () => {
	const titles = {
		'programmes/build-for-mobile-with-react-native': 'React Native App Development — Tinkercademy',
		'programmes/certificate-in-technology-foundations-harnessing-the-power-of-internet-of-things-and-creative-digital-making': 'IoT and Creative Digital Making (SMU Academy) — Tinkercademy',
		'programmes/certificate-in-technology-foundations-unleash-the-potential-of-blockchain-technology': 'Blockchain Foundations (SMU Academy) — Tinkercademy',
		'programmes/imda-apple-2027-tracka': 'App Design and Prototyping (Apple Track A) — Tinkercademy',
		'programmes/imda-apple-2027-trackb': 'Swift App Development (Apple Track B) — Tinkercademy',
		'programmes/imda-canva-2027': 'AI Product Design with Canva Code — Tinkercademy',
		'programmes/imda-figma-2027': 'UI/UX Design with Figma — Tinkercademy',
		'programmes/imda-minecraft-2025': 'MakeCode Arcade and Minecraft Game Development — Tinkercademy',
		'programmes/iotmaker': '3D Printing and IoT: Digital Maker — Tinkercademy',
		'programmes/mastering-the-web': 'Full-Stack Web Development — Tinkercademy',
		'programmes/unityarvr': 'Unity for AR/VR: Enter the Metaverse — Tinkercademy',
		'tutorials/access-denied-a-door-entry-tutorial': 'micro:bit Door Entry Alarm — Tinkercademy tutorials',
		'tutorials/build-your-own-micro-bit-security-door': 'micro:bit Keypad Security Door — Tinkercademy tutorials',
		'tutorials/micropython': 'MicroPython Projects for micro:bit — Tinkercademy tutorials',
		'tutorials/micropythoncomponents': 'MicroPython: Tinker Kit Components — Tinkercademy tutorials',
		'articles/create-a-landing-page-that-performs-great': 'GenAI Productivity & Training in Singapore — Tinkercademy',
		'articles/space-launch-system-strategies-corporate-learning': 'Corporate Learning: Lessons from Space Launch — Tinkercademy',
	};
	for (const [path, title] of Object.entries(titles)) {
		const $ = load(await read(`${path}/index.html`));
		assert.equal($('title').text(), title, path);
		assert.equal($('meta[property="og:title"]').attr('content'), title, path);
		assert.equal($('meta[name="twitter:title"]').attr('content'), title, path);
		assert.equal($('link[rel="canonical"]').attr('href'), `https://tinkercademy.com/${path}/`);
	}
	const dist = new URL('../../dist/', import.meta.url);
	for (const section of ['programmes', 'tutorials', 'articles']) {
		for (const slug of await readdir(new URL(`${section}/`, dist))) {
			const html = await read(`${section}/${slug}/index.html`).catch(() => null);
			if (html) assert.ok(!load(html)('title').text().includes('…'), `${section}/${slug}: clipped title`);
		}
	}
});

test('tutorials link to the current school workshop that matches their project', async () => {
	const tutorials = JSON.parse(await readFile(new URL('../../src/data/pages/tutorials.json', import.meta.url), 'utf8'));
	const python = new Set(['micro-bit-flappy-bird-game', 'micro-bit-snake-game']);
	assert.equal(tutorials.length, 24);
	for (const tutorial of tutorials) {
		const $ = load(await read(`tutorials/${tutorial.slug}/index.html`));
		const links = $('main a[href^="/programmes/"]');
		assert.equal($('h1').text(), tutorial.title, 'visible tutorial name stays intact');
		if (tutorial.slug === 'µ-remorse') {
			assert.equal(links.length, 0, 'no school workshop continues a C/C++ command-line project');
			continue;
		}
		const slug = python.has(tutorial.slug) ? 'python-programming-for-schools' : 'physical-computing-with-microbit';
		assert.equal(links.length, 1, tutorial.slug);
		assert.equal(links.attr('href'), `/programmes/${slug}/`, tutorial.slug);
		const destination = load(await read(`programmes/${slug}/index.html`));
		assert.equal(links.text(), destination('h1').text(), tutorial.slug);
		assert.ok($('[aria-labelledby="related-programme-heading"]').text().includes(tutorial.related_programme.context), tutorial.slug);
	}
});

test('mascot social previews retain a static fallback and limit video to the homepage', async () => {
	const image = 'https://tinkercademy.com/images/social/tinkercademy-v1.jpg';
	const video = 'https://tinkercademy.com/videos/tinkercademy-v1.mp4';
	for (const path of ['index.html', 'articles/index.html', 'programmes/iotmaker/index.html']) {
		const $ = load(await read(path));
		const customImage = path.startsWith('programmes/');
		const expectedImage = customImage ? 'https://tinkercademy.com/images/banners/iotmaker.webp' : image;
		assert.equal($('meta[property="og:image"]').attr('content'), expectedImage);
		assert.equal($('meta[name="twitter:image"]').attr('content'), expectedImage);
		assert.equal($('meta[name="twitter:card"]').attr('content'), 'summary_large_image');
		if (!customImage) {
			assert.equal($('meta[property="og:image:width"]').attr('content'), '1200');
			assert.equal($('meta[property="og:image:height"]').attr('content'), '630');
			assert.match($('meta[property="og:image:alt"]').attr('content'), /T Krobot/);
		} else {
			assert.equal($('meta[property="og:image:width"]').length, 0, 'do not attach default dimensions to course art');
		}
		if (path === 'index.html') {
			assert.equal($('meta[property="og:video"]').attr('content'), video);
			assert.equal($('meta[property="og:video:type"]').attr('content'), 'video/mp4');
			assert.equal($('meta[property="og:video:width"]').attr('content'), '1200');
			assert.equal($('meta[property="og:video:height"]').attr('content'), '630');
			assert.equal($('video').length, 0, 'social video must not add an autoplaying homepage element');
		} else {
			assert.equal($('meta[property^="og:video"]').length, 0);
		}
	}
	const sizes = await Promise.all([image, video].map(async (url) =>
		(await stat(new URL(`../../dist${new URL(url).pathname}`, import.meta.url))).size));
	assert.ok(sizes.every((size) => size > 0));
	assert.ok(sizes.reduce((sum, size) => sum + size, 0) < 2_000_000, 'keep share downloads small');
});

test('large tutorial animations use smaller playable media and static social images', async () => {
	const tutorials = JSON.parse(await readFile(new URL('../../src/data/pages/tutorials.json', import.meta.url), 'utf8'));
	const animated = tutorials.filter((tutorial) => tutorial.hero_video);
	assert.equal(animated.length, 2);
	const listing = load(await read('microbit/index.html'));
	for (const tutorial of animated) {
		const $ = load(await read(`tutorials/${tutorial.slug}/index.html`));
		const video = $('.hero-media video');
		assert.equal(video.length, 1, tutorial.slug);
		assert.equal(video.attr('aria-label'), tutorial.title);
		for (const attr of ['controls', 'muted', 'loop', 'playsinline']) assert.ok(video.is(`[${attr}]`), attr);
		assert.equal(video.attr('poster'), tutorial.hero_poster);
		assert.equal(video.find('source').attr('src'), tutorial.hero_video);
		assert.equal($(`img[src="${tutorial.hero_image}"]`).length, 0, 'original GIF is not downloaded');
		assert.equal($('meta[property="og:image"]').attr('content'), `https://tinkercademy.com${tutorial.hero_poster}`);
		assert.equal(listing(`a[href="/tutorials/${tutorial.slug}/"] img`).attr('src'), tutorial.hero_poster);
		const size = async (path) => (await stat(new URL(`../../dist${path}`, import.meta.url))).size;
		assert.ok(await size(tutorial.hero_video) + await size(tutorial.hero_poster) < await size(tutorial.hero_image) / 3);
	}
});

test('launch discovery fixes preserve crawlable destinations and distinct course summaries', async () => {
	const notFound = load(await read('404.html'));
	assert.match(notFound('meta[name="robots"]').attr('content') ?? '', /\bnoindex\b/);
	const redirects = await read('_redirects');
	assert.match(redirects, /^\/painttinkerer \/showcase\/ 301$/m);
	assert.match(redirects, /^\/tutorials\/finger-dexterity-game\/tutorials\/quick-maths\/ \/tutorials\/quick-maths\/ 301$/m);
	for (const path of ['showcase/index.html', 'tutorials/quick-maths/index.html']) {
		assert.equal(load(await read(path))('h1').length, 1);
	}
	const descriptions = [];
	for (const slug of ['code-for-fun-baseline-workshop', 'code-for-fun-ai-workshop']) {
		const $ = load(await read(`programmes/${slug}/index.html`));
		const description = $('meta[name="description"]').attr('content');
		assert.ok(description?.includes('schools'));
		assert.ok(!description.includes('Scheme of Work'));
		descriptions.push(description);
	}
	assert.notEqual(descriptions[0], descriptions[1]);
	const llms = await read('llms.txt');
	assert.match(llms, /^# Tinkercademy\n/);
	const links = [...llms.matchAll(/\]\((https:\/\/tinkercademy\.com\/[^)]*)\)/g)];
	assert.ok(links.length >= 5);
	for (const [, href] of links) {
		const path = new URL(href).pathname.slice(1);
		if (path.endsWith('/index.md')) {
			assert.match(await read(path), /^# .+\n/);
			continue;
		}
		const $ = load(await read(`${path}index.html`));
		assert.equal($('link[rel="canonical"]').attr('href'), href);
	}
});

test('programme Markdown alternatives preserve content and are discoverable', async () => {
	const sourceDir = new URL('../../src/content/programmes/', import.meta.url);
	const llms = await read('llms.txt');
	for (const file of await readdir(sourceDir)) {
		if (!file.endsWith('.md')) continue;
		const source = await readFile(new URL(file, sourceDir), 'utf8');
		const data = parse(source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '');
		const slug = file.slice(0, -3);
		const path = `programmes/${slug}/index.md`;
		if (data.archived) {
			await assert.rejects(read(path), { code: 'ENOENT' });
			assert.ok(!llms.includes(`/${slug}/index.md`));
			continue;
		}
		const markdown = await read(path);
		const canonical = `https://tinkercademy.com/programmes/${slug}/`;
		const $ = load(await read(`programmes/${slug}/index.html`));
		assert.ok(markdown.startsWith(`# ${data.title}\n`), slug);
		assert.ok(markdown.includes(`[View programme page](${canonical})`), slug);
		assert.ok(markdown.includes(data.cardBlurb), slug);
		if (data.duration) assert.ok(markdown.includes(`Duration: ${data.duration}`), slug);
		if (data.fit) {
			assert.ok(markdown.includes(`## ${data.fit.question}`), slug);
			assert.ok(markdown.includes(data.fit.answer), slug);
		}
		assert.match(markdown.split('\n## Enquiries')[0], /^## .+/m, slug);
		assert.doesNotMatch(markdown, /<(?:p|ul|li|table|div)\b|heroImage:|audienceIds:/);
		assert.equal($('head link[rel="alternate"][type="text/markdown"]').attr('href'), `${canonical}index.md`);
		assert.equal($('head link[rel="describedby"]').attr('href'), 'https://tinkercademy.com/llms.txt');
		assert.ok(llms.includes(`${canonical}index.md`), slug);
	}
	const workflows = await read('programmes/agentic-workflows-for-businesses/index.md');
	assert.match(workflows, /### Day 2: Redesign, build, and test/);
	assert.match(workflows, /\| 3-day course \(with business process consultations and capstone\) \| 3 days \| \$1,380 \|/);
	assert.doesNotMatch(workflows, /S\$500|S\$960/);
	assert.match(workflows, /\(https:\/\/tinkercademy.com\/programmes\/vibe-coding-for-digital-builders\/\)/);
	const microbit = await read('programmes/imda-microbit-2025/index.md');
	assert.match(microbit, /\| Course \| Course Code \| Hours \| Details \|/);
	assert.match(microbit, /P-MICROSOFT-MAKE-BASIC \/ P-MICROSOFT-MAKE-INTM/);
	const schools = await read('programmes/code-for-fun-ai-workshop/index.md');
	assert.match(schools, /!\[Illustration of an AI chip connected to robotics and data icons\]\(https:\/\/tinkercademy.com\/images\//);
	assert.match(schools, /\(mailto:imda_codesg@imda.gov.sg\)/);
});

test('production permits crawlers and advertises both sitemaps', async () => {
	const robots = await read('robots.txt');
	assert.match(robots, /User-agent: \*\nAllow: \/\nDisallow: \/review\//);
	assert.match(robots, /Sitemap: https:\/\/tinkercademy.com\/sitemap-index.xml/);
	assert.match(robots, /Sitemap: https:\/\/tinkercademy.com\/blog\/sitemap.xml/);
});

test('blog index freshness follows the latest story change, not publication ordering', async () => {
	const $ = load(await read('blog/sitemap.xml'), { xmlMode: true });
	const indexDate = $('url').filter((_, el) => $(el).find('loc').text() === 'https://tinkercademy.com/blog/').find('lastmod').text();
	const storyDates = $('url').filter((_, el) => /\/blog\/\d{4}\//.test($(el).find('loc').text()))
		.toArray().map((el) => Date.parse($(el).find('lastmod').text()));
	assert.equal(Date.parse(indexDate), Math.max(...storyDates));
});

test('blog animations offer AVIF sequences with the original lazy GIF fallback in Markdown and MDX', async () => {
	for (const slug of ['internship-report-unity-forever', 'my-exciting-and-fulfilling-internship-at-tinkertanker']) {
		const $ = load(await read(`blog/2020/${slug}/index.html`));
		const gifs = $('.blog-article__body img[src$=".gif"]');
		assert.ok(gifs.length, slug);
		for (const image of gifs.toArray()) {
			const src = $(image).attr('src');
			const gif = await stat(new URL(`../../dist${src}`, import.meta.url));
			if (gif.size <= 10_000_000) continue;
			const srcset = $(image).prev('picture > source[type="image/avif"]').attr('srcset');
			assert.ok(srcset, `missing animation for ${src}`);
			const avif = await readFile(new URL(`../../dist${srcset}`, import.meta.url));
			assert.equal(avif.toString('ascii', 8, 12), 'avis', `${srcset} must be animated`);
			assert.equal($(image).attr('loading'), 'lazy');
			assert.ok(avif.length < gif.size);
			const original = $(image).parent().next('.medium-image-caption').find(`a[href="${src}"]`);
			assert.match(original.text(), /GIF/, `still-only decoders need a link to ${src}`);
			assert.equal(original.attr('data-astro-prefetch'), 'false');
		}
	}
});

test('blog index preserves reviewed decorative hero images', async () => {
	const medium = new URL('../../src/content/blog/medium/', import.meta.url);
	const files = (await readdir(medium)).filter((path) => /\.mdx?$/.test(path));
	const decorative = [];

	for (const path of files) {
		const source = await readFile(new URL(path, medium), 'utf8');
		const frontmatter = parse(source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '');
		if (frontmatter.heroAltDecision === 'decorative') decorative.push(frontmatter);
	}

	const $ = load(await read('blog/index.html'));
	assert.ok(decorative.length > 0, 'expected reviewed decorative hero records');
	for (const story of decorative) {
		const image = $(`a[href$="/${story.slug}/"] img`);
		assert.equal(image.length, 1, `${story.slug}: blog index hero image`);
		assert.equal(image.attr('alt'), '', `${story.slug}: decorative alt`);
	}
});

test('oversized blog stills offer smaller WebPs without replacing the original', async () => {
	const index = load(await read('blog/index.html'));
	const story = load(await read('blog/2017/learning-from-teaching/index.html'));
	const maker = load(await read('blog/2017/making-it-to-maker-faire-singapore-2017/index.html'));
	const card = index('.story-card[href="/blog/2017/learning-from-teaching/"] img');
	const photo = story('.blog-article__body img').first();
	const file = (src) => new URL(`../../dist${src}`, import.meta.url);
	assert.equal(card.attr('src'), photo.attr('src'));
	assert.equal(story('meta[property="og:image"]').attr('content'), `https://tinkercademy.com${photo.attr('src')}`);
	for (const [image, cap] of [[card, 832], [photo, 1664], [maker('.blog-article__body img').first(), 1664]]) {
		const original = await stat(file(image.attr('src')));
		const source = image.prev('picture > source[type="image/webp"][sizes]');
		const candidates = source.attr('srcset')?.split(',').map((part) => part.trim().split(/\s+/));
		assert.deepEqual(candidates?.map(([, descriptor]) => descriptor), [`${cap / 2}w`, `${cap}w`], image.attr('src'));
		for (const [url, descriptor] of candidates) {
			const bytes = await readFile(file(url));
			const { format, width, height } = await sharp(bytes).metadata();
			assert.equal(format, 'webp');
			assert.equal(descriptor, `${width}w`);
			assert.ok(bytes.length < original.size / 5, url);
			assert.ok(Math.abs(height - width * image.attr('height') / image.attr('width')) <= 1, url);
		}
	}
	const small = load(await read('blog/2019/laser-cutting-for-dummies/index.html'));
	assert.ok(small('.blog-article__body img[width="114"]').is(':not(picture img)'), 'leave small diagrams alone');
	const python = load(await read('blog/2020/a-python-focused-internship/index.html'));
	assert.ok(python('.blog-article__body img[width="1910"]').is(':not(picture img)'), 'keep the lightweight Flask screenshot lossless');
});

test('dense blog PNGs offer one smaller WebP with every original pixel for pinch zoom', async () => {
	const kit = load(await read('blog/2020/my-exciting-and-fulfilling-internship-at-tinkertanker/index.html'));
	const apps = load(await read('blog/2023/unveiling-the-top-ai-based-apps-made-by-regular-teens/index.html'));
	const profiles = load(await read('blog/2023/a-sneak-peek-into-how-a-global-finance-firm-discovers-hidden-gems/index.html'));
	const hero = apps('.blog-article__body img').first();
	assert.equal(apps('meta[property="og:image"]').attr('content'), `https://tinkercademy.com${hero.attr('src')}`);
	assert.ok(profiles('.blog-article__body img[width="994"]').is(':not(picture img)'), 'leave the lighter profile screenshot alone');
	for (const image of [kit('.blog-article__body img[width="1408"]'), hero, profiles('.blog-article__body img[width="816"]')]) {
		const src = image.attr('src');
		assert.match(src, /\.png$/);
		const webp = image.prev('picture > source[type="image/webp"]').attr('srcset');
		assert.match(webp, /^\/blog-media\/[^,\s]+\.webp$/, src);
		const original = await readFile(new URL(`../../dist${src}`, import.meta.url));
		const variant = await readFile(new URL(`../../dist${webp}`, import.meta.url));
		assert.ok(variant.length < original.length, src);
		const { format, width, height } = await sharp(variant).metadata();
		assert.equal(format, 'webp');
		assert.equal(width, Number(image.attr('width')));
		assert.equal(height, Number(image.attr('height')));
		const rgba = (input) => sharp(input).ensureAlpha().raw().toBuffer();
		assert.ok((await rgba(original)).equals(await rgba(variant)), src);
	}
});

test('articles expose their actual publication date and Article schema', async () => {
	const articles = JSON.parse(await readFile(new URL('../../src/data/pages/articles.json', import.meta.url), 'utf8'));
	for (const article of articles) {
		const $ = load(await read(`articles/${article.slug}/index.html`));
		const schema = schemas($).find((item) => item['@type'] === 'Article');
		assert.ok(schema, article.slug);
		assert.equal(schema.headline, article.title);
		assert.equal(schema.url, $('link[rel="canonical"]').attr('href'));
		if (article.date) {
			assert.equal(schema.datePublished, new Date(article.date).toISOString());
			assert.equal($('time').attr('datetime'), schema.datePublished);
		}
		assert.equal($('h1').length, 1, `${article.slug}: single H1`);
		assert.ok($('meta[name="description"]').attr('content'));
	}
});

test('tutorials use truthful TechArticle schema without invented dates or steps', async () => {
	const tutorials = JSON.parse(await readFile(new URL('../../src/data/pages/tutorials.json', import.meta.url), 'utf8'));
	for (const tutorial of tutorials) {
		const $ = load(await read(`tutorials/${tutorial.slug}/index.html`));
		const schema = schemas($).find((item) => item['@type'] === 'TechArticle');
		assert.ok(schema, tutorial.slug);
		assert.equal(schema.headline, tutorial.title);
		assert.equal(schema.url, $('link[rel="canonical"]').attr('href'));
		assert.equal(schema.dateModified, undefined);
		assert.equal(schema.datePublished, undefined);
		assert.equal($('h1').length, 1, `${tutorial.slug}: single H1`);
		const description = $('meta[name="description"]').attr('content') ?? '';
		assert.ok(description.length >= 50 && description.length <= 160, `${tutorial.slug}: description length ${description.length}`);
	}
});

test('indexable HTML pages have complete image and search metadata', async () => {
	const dist = new URL('../../dist/', import.meta.url);
	const files = (await readdir(dist, { recursive: true })).filter((path) => path.endsWith('.html'));

	for (const path of files) {
		const $ = load(await readFile(new URL(path, dist), 'utf8'));
		if (!$('link[rel="canonical"]').length || $('meta[http-equiv="refresh"]').length) continue;

		assert.equal($('h1').length, 1, `${path}: single H1`);
		const description = $('meta[name="description"]').attr('content') ?? '';
		assert.ok(description.length >= 50 && description.length <= 160, `${path}: description length ${description.length}`);
		assert.equal($('img:not([alt])').length, 0, `${path}: image alt attributes`);
		let previousLevel = 0;
		for (const heading of $('main h1, main h2, main h3, main h4, main h5, main h6').toArray()) {
			const level = Number(heading.tagName.slice(1));
			assert.ok(level <= previousLevel + 1, `${path}: skipped level before ${$(heading).text()}`);
			previousLevel = level;
		}
	}
});

test('Bing-reported pages label images except explicitly hidden decorative copies', async () => {
	const paths = [
		'index.html',
		'programmes/swift-accelerator/index.html',
		'articles/space-launch-system-strategies-corporate-learning/index.html',
	];

	for (const path of paths) {
		const $ = load(await read(path));
		assert.equal($('img:not([alt]), img[alt=""]:not([aria-hidden="true"])').length, 0, path);
	}
});

test('SMU course enquiries go directly to SMU without Tinkercademy lead collection', async () => {
	for (const [slug, destination] of [
		['certificate-in-technology-foundations-harnessing-the-power-of-internet-of-things-and-creative-digital-making', 'harnessing-power-internet-things-and-creative-digital-making'],
		['certificate-in-technology-foundations-unleash-the-potential-of-blockchain-technology', 'certificate-technology-foundations-unleash-potential-blockchain-technology'],
	]) {
		const $ = load(await read(`programmes/${slug}/index.html`));
		const url = `https://academy.smu.edu.sg/courses/${destination}`;
		assert.equal($('form, iframe').length, 0, slug);
		assert.equal($('a[href*="jotform"], a[href^="mailto:hello@"], a[href^="tel:"], a[href="/contact-us/"]').length, 0, slug);
		assert.equal($('.prog-hero__actions a').first().attr('href'), url);
		assert.equal($('.prog-hero__actions a').last().attr('href'), 'mailto:enquiries.academy@smu.edu.sg');
		assert.equal(schemas($).find((schema) => schema['@type'] === 'Course').provider.name, 'SMU Academy');
		const markdown = await read(`programmes/${slug}/index.md`);
		assert.ok(markdown.includes(url));
		assert.ok(markdown.includes('mailto:enquiries.academy@smu.edu.sg'));
		assert.ok(!markdown.includes('#enquire'));
	}
	const control = load(await read('programmes/mastering-the-web/index.html'));
	assert.equal(control('form.contact-form').length, 1, 'independent course enquiries stay intact');
	assert.ok(control('a[href="mailto:hello@tk.sg"]').length > 0);
});

test('programme heroes preload the movable illustration and share the full card image', async () => {
	for (const slug of [
		'game-development-with-makecode-arcade',
		'mobile-app-development-with-thunkable',
		'creative-coding-with-p5js',
		'working-with-your-first-ai-agent',
	]) {
		const $ = load(await read(`programmes/${slug}/index.html`));
		const src = `/images/banners/${slug}-foreground.webp`;
		const hero = $('.prog-hero .banner-layers__foreground');
		assert.equal(hero.attr('src'), src);
		assert.equal(hero.attr('decoding'), 'sync');
		const preload = $(`link[rel="preload"][as="image"][href="${src}"]`);
		assert.equal(preload.length, 1);
		assert.match(hero.attr('srcset'), /-foreground-800\.webp 800w/);
		assert.equal(preload.attr('imagesrcset'), hero.attr('srcset'));
		assert.equal(preload.attr('imagesizes'), hero.attr('sizes'));
		assert.equal($('meta[property="og:image"]').attr('content'), `https://tinkercademy.com/images/banners/${slug}.webp`);
	}
});

test('2025 school examples route course enquiries to their current workshop in HTML and Markdown', async () => {
	for (const [example, current] of [
		['imda-microbit-2025', 'physical-computing-with-microbit'],
		['imda-minecraft-2025', 'game-development-with-makecode-arcade'],
	]) {
		const historical = load(await read(`programmes/${example}/index.html`));
		const workshop = load(await read(`programmes/${current}/index.html`));
		const href = `/programmes/${current}/#enquire`;
		assert.equal(historical('.prog-hero__actions a').attr('href'), href);
		assert.equal(historical('#enquire a').attr('href'), href);
		assert.equal(historical('form.contact-form').length, 0);
		assert.equal(workshop('#enquire input[name="q40_course"]').attr('value'), workshop('h1').text());

		const markdown = await read(`programmes/${example}/index.md`);
		assert.ok(markdown.includes(`https://tinkercademy.com${href}`));
		assert.ok(!markdown.includes(`/programmes/${example}/#enquire`));
	}
});

test('BrainHack CODE_EXP has one canonical series page and Schools card', async () => {
	const series = '/programmes/code-exp/';
	const legacy = '/programmes/code-exp-2025';
	const $ = load(await read('programmes/code-exp/index.html'));
	assert.equal($('link[rel="canonical"]').attr('href'), `https://tinkercademy.com${series}`);
	assert.deepEqual(
		$('.prog-body h3').toArray().map((heading) => $(heading).text().slice(0, 4)),
		['2026', '2025', '2024', '2023', '2022', '2021'],
	);
	assert.match(await read('programmes/code-exp/index.md'), /^## Editions$/m);
	assert.equal($('.prog-meta dt').filter((_, el) => $(el).text() === 'Type:').next().text(), 'Hackathon');
	assert.equal($('.prog-hero__actions a').first().attr('href'), '#enquire');
	assert.equal($('#enquire input[name="q40_course"]').attr('value'), 'BrainHack CODE_EXP');

	const schools = load(await read('schools/index.html'));
	const card = schools(`[data-programme-card]:has(a[href="${series}"])`);
	assert.equal(card.length, 1);
	assert.match(card.text(), /6 editions · 2021–2026/);
	assert.equal(schools(`[data-programme-card] a[href="${legacy}/"]`).length, 0);

	const fallback = load(await read('programmes/code-exp-2025/index.html'));
	assert.equal(fallback('meta[http-equiv="refresh"]').attr('content'), `0;url=${series}`);
	const redirects = (await read('_redirects')).split('\n');
	assert.ok(redirects.includes(`${legacy} ${series} 301`));
	assert.ok(redirects.includes(`${legacy}/ ${series} 301`));
	const sitemap = await read('sitemap-0.xml');
	assert.ok(sitemap.includes(`<loc>https://tinkercademy.com${series}</loc>`));
	assert.ok(!sitemap.includes(legacy));
});

test('web/mobile are ordinary Tinkercademy courses with normal enquiries and no SMU or historical framing', async () => {
	const unwantedCopy = /\bSMU\b|SkillsFuture|legacy|archiv|former|future interest|possible future|independent course|previous outline/i;
	const searchIndex = JSON.parse(await read('programme-search-index.json'));
	for (const type of ['web', 'mobile']) {
		const slug = `professional-certificate-in-${type}-application-development`;
		const title = `${type === 'web' ? 'Web' : 'Mobile'} Application Development`;
		const html = await read(`programmes/${slug}/index.html`);
		const $ = load(html);
		assert.equal($('h1').text(), title);
		assert.doesNotMatch(html, unwantedCopy, 'visible copy, metadata, forms and structured data');
		assert.equal($('.prog-hero__actions a').first().text().trim(), 'Enquire now');
		assert.equal($('.prog-hero__actions a').first().attr('href'), '#enquire');
		assert.equal($('.prog-hero__actions a').last().attr('href'), 'mailto:hello@tk.sg');
		assert.equal($('#enquire h2').text(), 'Submit enquiry');
		assert.equal($('form.contact-form').length, 1);
		assert.equal($('input[name="q40_course"]').attr('value'), title);
		assert.equal($('a[href*="academy.smu.edu.sg"]').length, 0);
		const schema = schemas($).find((schema) => schema['@type'] === 'Course');
		assert.equal(schema.provider.name, 'Tinkercademy');
		assert.equal(schema.hasCourseInstance, undefined);
		assert.equal(schema.offers, undefined);
		for (const page of ['courses-all', 'courses-professionals', 'professionals', 'individuals']) {
			const listing = load(await read(`${page}/index.html`));
			const card = listing(`[data-programme-card]:has(a[href="/programmes/${slug}/"])`);
			assert.equal(card.length, 1, `${page}: ${slug}`);
			assert.equal(card.find('h2').text(), title);
			assert.doesNotMatch(card.text(), unwantedCopy);
			assert.doesNotMatch(card.text(), /2 days\/module/);
		}
		const markdown = await read(`programmes/${slug}/index.md`);
		assert.doesNotMatch(markdown, unwantedCopy);
		assert.match(markdown, /Enquire now/);
		const searchResult = searchIndex.find((item) => item.slug === slug);
		assert.equal(searchResult.title, title);
		assert.doesNotMatch(JSON.stringify(searchResult), unwantedCopy);
	}
	for (const path of ['about-us/index.html', 'professionals/index.html']) {
		const $ = load(await read(path));
		assert.equal($('img[alt="SMU Academy"]').length, 0, 'disputed logo is not displayed');
	}
});
