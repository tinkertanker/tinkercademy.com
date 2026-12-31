// Run after pnpm build. Keep the review site separate from the production output.
import { cp, readFile, writeFile } from 'node:fs/promises';
const output = 'output/cameos';
await cp('dist', output, { recursive: true });
await cp('scripts/cameos/assets', output + '/cameos', { recursive: true });
const pages = [
	['', 'peek'],
	['schools', 'guard'],
	['courses-all', 'gap', 'data-course-listing', 'results'],
	[
		'tutorials/access-denied-a-door-entry-tutorial',
		'help',
		'<h2>Materials',
		'materials',
	],
	['about-us', 'sleep', '<footer ', 'off-duty'],
];
for (const [path, scene, marker, anchor] of pages) {
	const file = output + '/' + path + '/index.html';
	let html = await readFile(file, 'utf8');
	if (marker) {
		if (!html.includes(marker)) throw Error('Missing ' + marker);
		html = html.replace(
			marker,
			marker.startsWith('<')
				? marker.replace(/^<\w+/, (tag) => tag + ' id="' + anchor + '"')
				: 'id="' + anchor + '" ' + marker,
		);
	}
	html = html
		.replace(
			'</head>',
			'<link rel="stylesheet" href="/cameos/style.css"></head>',
		)
		.replace(
			'</body>',
			'<script type="module" src="/cameos/main.js" data-scene="' +
				scene +
				'"></script></body>',
		);
	await writeFile(file, html);
}
