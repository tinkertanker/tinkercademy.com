// Artwork shares a 680 × 480 stage with the trimmed sticker group. Keep
// illustration and stickers together when the stage moves above the title.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const box = (x, y, w, h, fill, r = 0) =>
	`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const line = (d, color, width = 2, dash = 'none') =>
	`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
const ring = (x, y, r, color, width = 2) =>
	`<circle cx="${x}" cy="${y}" r="${r}" stroke="${color}" fill="none" stroke-width="${width}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
const gold = '#ffce62',
	coral = '#ff8063',
	mint = '#6ce8cd',
	lilac = '#b09aff';
const spectrum = [coral, gold, mint, lilac];

// Only fade the decoration. Hardware, screens and T Krobot stay opaque.
function fade(art) {
	return `<defs>
		<linearGradient id="edges" gradientUnits="userSpaceOnUse" x2="680">
			<stop stop-color="black"/><stop offset=".07" stop-color="#060606"/>
			<stop offset=".15" stop-color="#383838"/><stop offset=".32" stop-color="white"/>
			<stop offset=".77" stop-color="white"/><stop offset=".95" stop-color="#171717"/>
			<stop offset="1" stop-color="black"/>
		</linearGradient>
		<linearGradient id="ends" gradientUnits="userSpaceOnUse" x2="0" y2="480">
			<stop stop-color="black"/><stop offset=".09" stop-color="white"/>
			<stop offset=".93" stop-color="white"/><stop offset="1" stop-color="black"/>
		</linearGradient>
		<mask id="sides">${box(0, 0, 680, 480, 'url(#edges)')}</mask>
		<mask id="endsMask">${box(0, 0, 680, 480, 'url(#ends)')}</mask>
	</defs><g mask="url(#sides)"><g mask="url(#endsMask)">${art}</g></g>`;
}

function stars() {
	return repeat(32, (i) =>
		group(
			`translate(${((i * 143) % 620) + 30} ${((i * i * 23) % 372) + 36}) scale(${0.4 + (i % 4) * 0.22})`,
			'<path fill="#fff2ba" d="M-8 -2H-2V-8H2V-2H8V2H2V8H-2V2H-8Z"/>',
		),
	);
}

function arcade() {
	return (
		stars() +
		dot(387, 219, 152, '#ffb750') +
		repeat(12, (i) => box(222, 180 + i * 16, 330, i + 2, '#ff7056')) +
		repeat(3, (k) =>
			repeat(44, (i) => {
				const y = 294 + 58 * k + Math.sin(i * 0.24 + k * 3) * 45 + Math.cos(i * 0.6) * 15;
				return box(i * 16, Math.round(y / 16) * 16, 17, 270, ['#a55099', '#563c9e', '#302467'][k]);
			}),
		) +
		repeat(3, (i) => box(76 + i * 46, 106 - (i % 2) * 24, 24, 34, gold, 8))
	);
}

function heart() {
	return repeat(25, (i) =>
		box(
			(i % 5) * 16,
			Math.floor(i / 5) * 16,
			12,
			12,
			'0101011111111110111000100'[i] === '1' ? '#ff5347' : '#665289',
			2,
		),
	);
}

function circuit() {
	const traces = [
		'M0 310H32L78 264V150L156 72H277',
		'M0 336H42L98 280V166L172 92H258',
		'M0 362H60L118 304V180L186 112H236',
		'M350 80H510L610 180H680',
		'M380 60H530L630 160H680',
		'M410 40H550L650 140H680',
		'M225 422H310L354 378H500L570 308H680',
		'M245 442H330L374 398H520L590 328H680',
		'M205 402H290L334 358H480L550 288H680',
	];
	const pads = [
		[277, 72],
		[258, 92],
		[236, 112],
		[350, 80],
		[380, 60],
		[410, 40],
		[225, 422],
		[245, 442],
		[205, 402],
	];
	return (
		grid() +
		repeat(traces.length, (i) => {
			const color = [mint, gold, '#619bff'][i % 3];
			return line(traces[i], color, 4) + ring(...pads[i], 7, color, 4);
		})
	);
}

function grid() {
	return `<g opacity=".23">${repeat(25, (i) => line(`M${i * 28} 0v480M0 ${i * 28}h680`, '#89fcff', 1))}</g>`;
}

function gear(x, y, r, teeth, color, angle) {
	return group(
		`translate(${x} ${y}) rotate(${angle}) scale(${r / 100})`,
		repeat(teeth, (i) => group(`rotate(${(360 * i) / teeth})`, box(-9, -109, 18, 22, color, 4))) +
			ring(0, 0, 84, color, 22) +
			repeat(6, (i) => group(`rotate(${i * 60})`, box(-7, 0, 14, 80, color))) +
			ring(0, 0, 17, color, 15),
	);
}

function printing() {
	const grid = repeat(22, (i) => line(`M${-450 + i * 48} 480l960 -480M${-380 + i * 48} 0l960 480`, '#4685aa', 1));
	const guides = [
		[0, 98],
		[174, 0],
		[0, -98],
		[-174, 0],
	]
		.map(([x, y]) => line(`M${x} ${y}v-171`, '#b6e9ff', 2, '5 7'))
		.join('');
	const slices = repeat(4, (i) =>
		group(
			`translate(0 ${-i * 54})`,
			`
		<path d="M-174 0L0 98L174 0v19L0 117L-174 19Z" fill="${['#106a98', '#168cad', '#2bbab8', '#dd6040'][i]}"/>
		<path d="M-174 0L0 98L174 0L0 -98Z M-125 0L0 -70L125 0L0 70Z" fill-rule="evenodd" fill="${['#26bad1', '#33dfcc', '#92ffe3', '#ffad56'][i]}" stroke="#fff4c9" stroke-width="2"/>
		${repeat(3, (j) => line(`M-174 ${5 * j + 4}l174 98l174 -98`, '#133454', 0.8))}`,
		),
	);
	return grid + group('translate(394 280) scale(.92)', guides + slices);
}

function library() {
	return (
		repeat(6, (i) =>
			group(
				`translate(${88 + i * 58} ${190 - i * 30}) rotate(${i * 8 - 27})`,
				box(0, 0, 151, 206, ['#226663', '#248d86', '#29b7a5', '#87dec0', '#bce8b9', '#ffe7a2'][i], 12) +
					repeat(6, (j) => line(`M22 ${30 + 20 * j}h${[47, 99, 84, 65, 93, 46][j]}`, '#123c51', 6)),
			),
		) +
		repeat(14, (i) =>
			line(`M0 ${315 + i * 5} Q258 ${487 - i * 6} 400 ${387 - i * 5} T680 ${258 - i * 7}`, '#92f6d4', 1.15),
		)
	);
}

function branches() {
	return (
		repeat(3, (i) =>
			group(
				`translate(0 ${i * 23})`,
				line(
					`M0 83H197Q236 83 262 109L291 138Q317 164 358 164H${504 + i * 23}V283q0 66 -66 66H382Q352 349 329 376L315 390Q295 412 259 412H0`,
					[coral, gold, lilac][i],
					7,
				),
			),
		) +
		line('M0 129H173Q206 129 232 103L261 74Q285 50 322 50H456Q504 50 504 100V164', mint, 7) +
		[
			[129, 83, coral],
			[173, 129, mint],
			[370, 50, mint],
			[504, 164, mint],
			[421, 349, coral],
			[406, 395, lilac],
		]
			.map(([x, y, c]) => dot(x, y, 15, c) + dot(x, y, 8, '#201741'))
			.join('')
	);
}

function sunrise() {
	return (
		`<g opacity=".36">${repeat(24, (i) => ring(354, 249, 136 + i * 8, '#ffc47b', 1))}</g>` +
		dot(354, 249, 130, '#ffad5d') +
		repeat(42, (i) =>
			line(`M-140 ${290 + i * 6}C130 ${80 + i * 12} 433 ${570 - i * 3} 800 ${82 + i * 8}`, '#f99163', 1.4),
		)
	);
}

function workflow() {
	return (
		repeat(11, (i) =>
			group(
				`translate(0 ${i * 22})`,
				line(
					'M0 104H60Q110 104 140 74L182 32Q202 12 234 12H410Q450 12 480 42L580 142H700',
					i === 3 ? gold : '#199584',
					i === 3 ? 5 : 1.5,
				),
			),
		) +
		[
			[103, 165],
			[167, 113],
			[307, 78],
			[428, 80],
			[552, 180],
		]
			.map(([x, y]) => dot(x, y, 11, gold) + dot(x, y, 6, '#082c33'))
			.join('')
	);
}

function wireframes() {
	return (
		grid() +
		repeat(3, (i) =>
			group(
				`translate(${95 + i * 167} ${104 - (i % 2) * 55})`,
				`<g stroke="${[mint, gold, coral][i]}" stroke-width="3">${box(0, 0, 144, 263, 'none', 16)}${box(16, 43, 112, 88, 'none', 4)}</g>` +
					line('M17 130L126 43M17 43L127 130M55 20h32M17 156h96M17 175h68', [mint, gold, coral][i], 3),
			),
		)
	);
}

function orbit() {
	return repeat(3, (i) =>
		group(
			`rotate(${i * 60 - 30} 340 240)`,
			`<ellipse cx="340" cy="240" rx="240" ry="100" fill="none" stroke="${spectrum[i]}" stroke-width="4"/>` +
				dot(580, 240, 11, spectrum[i]),
		),
	);
}

function bezier() {
	return (
		line('M50 349C80 10 421 -12 537 138S620 310 620 310', gold, 6) +
		line('M421 -12L537 138L653 288M50 349L80 10', mint, 2) +
		dot(653, 288, 11, mint) +
		box(526, 127, 22, 22, coral) +
		repeat(5, (i) => box(126 + i * 64, 374, 53, 53, [coral, gold, mint, lilac, '#fff2d9'][i], 8))
	);
}

function skyline() {
	return repeat(2, (j) =>
		repeat(22, (i) => {
			const y = 277 + j * 95 + 68 * Math.cos(i * 4 + j);
			return (
				box(i * 32, y, 31, 320, ['#546bb5', '#232955'][j]) +
				repeat(4, (k) => box(i * 32 + 7, y + 9 + k * 18, 14, 5, k % 2 ? mint : gold))
			);
		}),
	);
}

const motifs = {
	arcade,
	circuit,
	printing,
	library,
	branches,
	sunrise,
	workflow,
	wireframes,
	orbit,
	bezier,
	blocks: () =>
		repeat(7, (i) =>
			line(
				`M0 ${340 + i * 18}H${40 + i * 14}l135 -135V${112 - i * 12}l44 -44H700`,
				['#6456cf', '#a785ff', coral, gold, mint, '#6575df', '#4945ac'][i],
				8,
			),
		) +
		stars() +
		box(82, 58, 110, 110, '#212056', 12) +
		group('translate(99 75)', heart()) +
		group('translate(534 100) scale(.62)', heart()),
	mechanics: () =>
		gear(210, 179, 120, 20, '#ee8847', 7) +
		gear(394, 109, 76, 13, gold, 4) +
		gear(484, 193, 47, 10, '#ed566d', 5) +
		line('M55 342Q80 390 158 391H378Q425 391 437 422H564', gold, 3, '6 11'),
	flight: () =>
		grid() +
		line('M0 390H315V300L522 93H340V52H135V145', gold, 5, '10 12') +
		[
			[315, 390],
			[315, 300],
			[522, 93],
			[340, 52],
			[135, 52],
		]
			.map(([x, y]) => ring(x, y, 11, mint, 5))
			.join(''),
	launch: () =>
		stars() +
		repeat(5, (i) => line(`M${42 + i * 46} 466L${352 + i * 46} 48`, spectrum[i % 4], 6)) +
		dot(490, 112, 48, gold),
	platforms: () => stars() + skyline() + repeat(5, (i) => box(80 + i * 86, 145 - (i % 3) * 37, 65, 21, gold, 3)),
	voxels: () =>
		stars() +
		repeat(8, (i) =>
			group(
				`translate(${76 + i * 74} ${352 - 40 * (i % 3)})`,
				'<path fill="#6bc982" d="M0 0l40 -23 40 23 -40 23Z"/><path fill="#c47742" d="M0 0l40 23v92L0 92Z"/><path fill="#905139" d="M40 23L80 0v92L40 115Z"/>',
			),
		),
	city: () => stars() + dot(347, 186, 138, coral) + skyline(),
	canvas: () => repeat(34, (i) => group(`rotate(${i * 10.6} 340 240)`, ring(443, 240, 107, spectrum[i % 4], 3))),
	vision: () =>
		grid() +
		repeat(3, (i) =>
			group(
				`translate(${100 + i * 163} ${112 - (i % 2) * 60})`,
				line('M0 32V0H32M90 0H122V32M122 90V122H90M32 122H0V90', mint, 6) + dot(61, 61, 30, spectrum[i]),
			),
		),
	model: () =>
		repeat(3, (k) =>
			repeat(4, (i) =>
				line(`M${130 + k * 145} ${98 + i * 98}L${275 + k * 145} ${98 + ((i * 3 + k) % 4) * 98}`, mint, 3),
			),
		) + repeat(4, (k) => repeat(4, (i) => dot(130 + k * 145, 98 + i * 98, 15, spectrum[k]))),
	charts: () =>
		grid() +
		repeat(12, (i) => box(65 + i * 46, 360 - 24 * i, 32, 24 * i + 52, i % 3 ? '#249985' : mint, 5)) +
		line('M0 264L181 161L286 188L416 76L481 122L680 12', gold, 6),
	signal: () =>
		grid() +
		repeat(4, (i) => line(`M0 ${245 + i * 9}h110l50 -160 76 338 68 -225h145l34 -103 70 150H680`, spectrum[i], 4)),
	radio: () => repeat(11, (i) => ring(331, 250, 52 + 20 * i, i % 3 ? '#2ab8ad' : gold, 3)) + stars(),
	chain: () =>
		repeat(6, (i) =>
			group(
				`translate(${65 + i * 87} ${166 + Math.sin(i) * 90}) rotate(-25)`,
				`<g stroke="${spectrum[i % 4]}" stroke-width="14">${box(0, 0, 139, 77, 'none', 38)}</g>`,
			),
		) + grid(),
	space: () => stars() + orbit(),
	devices: () => wireframes() + line('M42 397H320L385 332H672', gold, 4, '9 9'),
	navigation: () =>
		grid() +
		line('M0 110H215L274 51H435L501 117V337L431 407H0', mint, 5) +
		[
			[130, 110],
			[355, 51],
			[501, 213],
			[230, 407],
		]
			.map(
				([x, y]) =>
					box(x - 42, y - 23, 84, 46, gold, 22) + line(`M${x - 16} ${y}h32m-10 -10l10 10 -10 10`, '#452057', 4),
			)
			.join(''),
	swift: () =>
		stars() +
		repeat(6, (i) => line(`M0 ${128 + i * 56}Q340 ${530 - i * 58} 680 ${20 + i * 20}`, spectrum[i % 4], 6)),
	palette: () =>
		repeat(8, (i) => group(`rotate(${i * 13 - 48} 340 375)`, box(260, 50, 160, 340, spectrum[i % 4], 20))),
	code: () =>
		repeat(6, (i) =>
			group(
				`translate(0 ${48 + i * 67})`,
				repeat(4, (k) =>
					box(54 + k * 146 + (i % 2) * 36, 0, 85 + ((i + k) % 3) * 23, 16, spectrum[(i + k) % 4], 8),
				),
			),
		),
	terminal: () => grid() + repeat(5, (i) => line(`M${28 + i * 102} 40l148 190 -148 197`, spectrum[i % 4], 8)),
	servers: () =>
		repeat(5, (i) =>
			group(
				`translate(${108 + i * 15} ${48 + i * 78})`,
				`<g stroke="${spectrum[i % 4]}" stroke-width="4">${box(0, 0, 410, 62, 'none', 10)}</g>` +
					repeat(3, (k) => dot(28 + k * 25, 32, 7, spectrum[k])),
			),
		),
	world: () =>
		grid() +
		repeat(
			6,
			(i) =>
				`<ellipse cx="340" cy="240" rx="${34 + i * 34}" ry="202" fill="none" stroke="${mint}" stroke-width="2"/>`,
		) +
		repeat(5, (i) => line(`M0 ${112 + i * 65}H680`, mint, 2)),
	studio: () =>
		stars() +
		repeat(18, (i) =>
			group(
				`rotate(${i * 4 - 37} 340 240)`,
				`<g stroke="${spectrum[i % 4]}" stroke-width="2">${box(164, 94, 352, 292, 'none', 42)}</g>`,
			),
		),
};

export function courseArt({ motif, frame = [100, 80, 480, 320] }, stickers) {
	const [x, y, w, h] = frame;
	return `${fade(motifs[motif]())}
		<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${stickers.toString('base64')}"/>`;
}
