#!/usr/bin/env node
/* Fails if visitor-facing text in dist/ contains a straight ' or ".
   Copy uses ’ ‘ ’ “ ” (docs/writing-style-guide.md, rule 11). Run after `pnpm build`.
   Checks text nodes, alt/title/aria-label/placeholder attributes, meta
   descriptions and JSON-LD strings. Skips code, pre, script, style and markup. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as cheerio from 'cheerio';

const DIST = 'dist';
const STRAIGHT = /['"]/;
const SKIP_TAGS = 'code, pre, kbd, samp, script, style, svg, template, textarea, noscript';
const ATTRS = ['alt', 'title', 'aria-label', 'placeholder'];
const META = 'meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]';
const JSONLD_SKIP_KEYS = new Set(['@context', '@type', '@id', 'url', 'image', 'logo', 'sameAs']);

/* Code shown outside a <code> element. Matched against the whole trimmed string. */
const ALLOWED = [
	/^MORSE_(?:CODE|DECODE) = \{.*\}$/s, // Python dicts in the micro:bit wire transmission tutorial
	/print\("Hello, world!"\)/, // alt text describing a Python snippet
];

function* htmlFiles(dir) {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) yield* htmlFiles(path);
		else if (name.endsWith('.html')) yield path;
	}
}

const problems = [];
function check(page, where, value) {
	const text = value.trim();
	if (!STRAIGHT.test(text) || /^https?:\/\//.test(text)) return;
	if (ALLOWED.some((pattern) => pattern.test(text))) return;
	const at = text.search(STRAIGHT);
	problems.push(`${page}  ${where}: …${text.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, ' ')}…`);
}

function walkJson(page, value, key = '') {
	if (JSONLD_SKIP_KEYS.has(key)) return;
	if (typeof value === 'string') check(page, 'JSON-LD', value);
	else if (Array.isArray(value)) value.forEach((item) => walkJson(page, item, key));
	else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walkJson(page, v, k);
}

for (const file of htmlFiles(DIST)) {
	const page = `/${relative(DIST, file)}`;
	const $ = cheerio.load(readFileSync(file, 'utf8'));

	$('script[type="application/ld+json"]').each((_, el) => {
		try {
			walkJson(page, JSON.parse($(el).text()));
		} catch {
			/* Invalid JSON-LD is another check’s job. */
		}
	});
	$(META).each((_, el) => check(page, 'meta', $(el).attr('content') ?? ''));
	for (const attr of ATTRS) $(`[${attr}]`).each((_, el) => check(page, `@${attr}`, $(el).attr(attr)));

	$(SKIP_TAGS).remove();
	$('*')
		.contents()
		.each((_, node) => {
			if (node.type === 'text') check(page, 'text', node.data);
		});
}

if (problems.length) {
	console.error(`Straight quotes in visitor-facing copy (use ’ ‘ ’ “ ”):\n${problems.join('\n')}`);
	process.exit(1);
}
console.log('No straight quotes in copy.');
