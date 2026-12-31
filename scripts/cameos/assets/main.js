// Transparent stills from stickers.tk.sg/3d/ — no 3D engine on the page.
const asset = (name) => '/cameos/' + name + '.webp';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function onceVisible(target, run) {
	const observer = new IntersectionObserver(
		(entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				observer.disconnect();
				run();
			}
		},
		{ rootMargin: '-65px 0px -8%' },
	);
	observer.observe(target);
}
function button(parent, label, kind) {
	const el = document.createElement('button');
	el.type = 'button';
	el.className = 'cameo ' + kind;
	el.setAttribute('aria-label', label);
	parent.append(el);
	return el;
}
function peek() {
	const card = document.querySelector('.home-popular__grid article');
	const el = button(card, 'Play peekaboo with T Krobot', 'peek');
	el.innerHTML = '<span></span><i></i><i></i>';
	onceVisible(card, () => el.classList.add('up'));
	let timer;
	el.onclick = () => {
		clearTimeout(timer);
		el.classList.toggle('up');
		if (!el.classList.contains('up'))
			timer = setTimeout(() => el.classList.add('up'), 1800);
	};
}
function reactions(el, rest, poses) {
	let index = 0,
		timer;
	const image = new Image();
	image.alt = '';
	image.src = asset(rest);
	el.append(image);
	el.onclick = () => {
		clearTimeout(timer);
		image.src = asset(poses[index++ % poses.length]);
		if (!motion.matches)
			image.animate(
				[
					{ transform: 'translateY(0)' },
					{ transform: 'translateY(-5%)' },
					{ transform: 'translateY(0)' },
				],
				{ duration: 310 },
			);
		timer = setTimeout(() => (image.src = asset(rest)), 1700);
	};
}
function guard() {
	const hero = document.querySelector('.aud-hero');
	const art = hero.querySelector('.banner-layers__foreground');
	const el = button(hero, 'Say hello to T Krobot', 'guard');
	reactions(el, 'idle', ['greetings', 'sus', 'facepalm']);
	// The Schools foreground is a contain-fit 967 × 474 illustration.
	function place() {
		const frame = art.getBoundingClientRect(),
			box = hero.getBoundingClientRect();
		const width = Math.min(frame.width, (frame.height * 967) / 474),
			height = (width * 474) / 967;
		Object.assign(el.style, {
			left: frame.left - box.left + frame.width / 2 + width * 0.155 + 'px',
			top: frame.top - box.top + frame.height / 2 - height * 0.42 + 'px',
			height: height * 0.84 + 'px',
			width: width * 0.29 + 'px',
		});
		const x = (frame.width - width) / 2,
			y = (frame.height - height) / 2;
		const point = (a, b) => x + width * a + 'px ' + (y + height * b) + 'px';
		art.style.clipPath =
			'polygon(0 0,' +
			point(0.55, 0) +
			',' +
			point(0.55, 0.5) +
			',' +
			point(0.66, 0.5) +
			',' +
			point(0.66, 1) +
			',0 100%)';
	}
	const observer = new ResizeObserver(place);
	observer.observe(hero);
	observer.observe(art);
	place();
}
function gap() {
	const grid = document.querySelector('[data-course-grid]');
	const el = document.createElement('span');
	el.className = 'cameo gap';
	el.setAttribute('aria-hidden', 'true');
	let timer;
	function place() {
		const cards = grid.querySelectorAll('article:not([hidden])');
		const card = cards[cards.length - 1];
		if (!card || cards.length === grid.querySelectorAll('article').length) {
			el.remove();
			return;
		}
		el.classList.toggle(
			'below',
			grid.getBoundingClientRect().right - card.getBoundingClientRect().right <
				95,
		);
		if (el.parentNode !== card) card.append(el);
	}
	const changes = new MutationObserver(() => {
		clearTimeout(timer);
		timer = setTimeout(place, 250);
	});
	changes.observe(grid, {
		subtree: true,
		attributes: true,
		attributeFilter: ['hidden'],
	});
	new ResizeObserver(place).observe(grid);
	place();
}
function help() {
	const last = document.querySelector('#materials + ul li:last-child');
	last.classList.add('buzzer');
	onceVisible(last, () => last.classList.add('delivered'));
}
function sleep() {
	const footer = document.querySelector('.site-footer');
	const el = button(footer, 'Wake T Krobot', 'sleep');
	reactions(el, 'snooze', ['idle']);
}
const scenes = { peek, guard, gap, help, sleep };
scenes[document.querySelector('script[data-scene]').dataset.scene]();
