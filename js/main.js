{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seen = (el, fn, o) => new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), o).observe(el);

/* ---------- language ----------
   English text is in index.html, Russian in js/ru.js. A link ending in #ru or ?lang=ru opens in Russian (#en, ?lang=en in English);
   otherwise the visitor's last choice counts, then the browser language. */
const asked = (location.hash.match(/^#(en|ru)$/) || location.search.match(/[?&]lang=(en|ru)\b/) || [])[1];
let saved = null; try { saved = localStorage.getItem('lang'); } catch {}
let lang = asked || (saved === 'ru' || saved === 'en' ? saved : /^ru\b/i.test(navigator.language) ? 'ru' : 'en');
const t = s => lang === 'ru' ? RU[s] ?? s : s;                       // interface text
const own = (o, k) => lang === 'ru' && o[k + '_ru'] || o[k];          // artwork title or project
const both = o => `${own(o, 'title')}, ${own(o, 'project')}`;
const redraw = [];                                                    // what to run again when the language changes
const fixed = [...$$('[data-t]').map(el => [el, 'textContent', el.textContent.trim()]),
  ...$$('[aria-label]:not(#play, #lang button)').map(el => [el, 'ariaLabel', el.ariaLabel]), ...$$('.cards img').map(el => [el, 'alt', el.alt]),
  [$('meta[name=description]'), 'content', $('meta[name=description]').content]];
const pageTitle = document.title;
const setFixed = () => {
  document.documentElement.lang = lang; document.title = t(pageTitle);
  fixed.forEach(([el, k, s]) => el[k] = t(s));
  $$('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang));
};
setFixed(); redraw.push(setFixed);
$('#lang').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.dataset.l === lang) return;
  lang = b.dataset.l; try { localStorage.setItem('lang', lang); } catch {}
  if (asked) history.replaceState(null, '', '#' + lang);
  redraw.forEach(f => f());
};

/* ---------- hero slides ----------
   accent = colour the whole site takes while this slide is on screen
   pos    = which part of the picture stays visible when it is cropped */
const SLIDES = [
  { id: 'dark-elf',       title: 'Dark Elf', title_ru: 'Тёмная эльфийка',        project: 'Lineage 2 Essence, splash art', project_ru: 'Lineage 2 Essence, сплэш-арт',  accent: '#97a4ff', pos: '22% 20%' },
  { id: 'yoimia',         title: 'Yoimia', title_ru: 'Ёимия',          project: 'Genshin Impact, fan art', project_ru: 'Genshin Impact, фан-арт',        accent: '#ffb13d', pos: '50% 22%' },
  { id: 'rose-vain',      title: 'Rose Vain', title_ru: 'Rose Vain',       project: 'Lineage 2, splash art contest', project_ru: 'Lineage 2, конкурс сплэш-артов',  accent: '#ff5f6d', pos: '76% 20%' },
  { id: 'oketrah',        title: 'Oketrah', title_ru: 'Окетра',         project: '13 Flames, fan art', project_ru: '13 Flames, фан-арт',             accent: '#4fd0d6', pos: '52% 22%' },
  { id: 'winter-paladin', title: 'Winter paladin', title_ru: 'Зимний паладин',  project: 'Lineage 2, banner', project_ru: 'Lineage 2, баннер',              accent: '#8fccff', pos: '72% 20%' },
  { id: 'eva-concert',    title: 'Eva project', title_ru: 'Проект Eva',     project: 'Lineage 2, illustration', project_ru: 'Lineage 2, иллюстрация',        accent: '#f6a878', pos: '88% 30%' },
  { id: 'julia',          title: 'Julia', title_ru: 'Julia',           project: 'Blade & Soul, splash art', project_ru: 'Blade & Soul, сплэш-арт',       accent: '#ff7a5c', pos: '48% 25%' },
  { id: 'warface-go',     title: 'Loading screen', title_ru: 'Загрузочный экран',  project: 'Warface GO', project_ru: 'Warface GO',                     accent: '#ff9a52', pos: '48% 25%' },
];
const N = SLIDES.length, hero = $('#top'), track = $('#track'), dots = $('#dots');
track.innerHTML = [...SLIDES, SLIDES[0]].map((s, i) => `<div class="slide" ${i === N ? 'aria-hidden="true"' : ''}>
  <img style="--pos:${s.pos}" src="img/hero/${s.id}.webp" srcset="img/hero/${s.id}-m.webp 1300w, img/hero/${s.id}.webp 2400w" sizes="(max-width:760px) 130vh, 100vw"
  ${i ? 'loading="lazy"' : 'fetchpriority="high"'} draggable="false"></div>`).join('');
dots.innerHTML = SLIDES.map(() => '<button type="button"><i></i></button>').join('');
const slides = $$('.slide', track), pics = slides.map(s => $('img', s)), dotBtns = $$('button', dots);
let now = -1, raf = 0;

const nameSlides = () => {
  pics.forEach((im, k) => im.alt = both(SLIDES[k % N]));
  dotBtns.forEach((b, k) => b.ariaLabel = `${t('Show')} ${own(SLIDES[k], 'title')}`);
  if (now < 0) return;
  $('#cap strong').textContent = own(SLIDES[now], 'title');
  $('#cap span').textContent = own(SLIDES[now], 'project');
};
redraw.push(nameSlides);
const show = i => {
  if (i === now) return;
  now = i;
  const s = SLIDES[i];
  document.documentElement.style.setProperty('--accent', s.accent);
  nameSlides();
  dotBtns.forEach((b, k) => { b.classList.toggle('on', k === i); b.toggleAttribute('aria-current', k === i); });
  slides.forEach((el, k) => el.classList.toggle('on', k % N === i));
  const ahead = pics[i + 1]; if (ahead) ahead.loading = 'eager';
};
const onTrack = () => {
  const p = track.scrollLeft / (track.clientWidth || 1);
  if (!calm) pics.forEach((im, k) => { if (Math.abs(p - k) < 1.01) im.style.transform = `translateX(${(p - k) * 32}%)`; });
  show(Math.round(p) % N);
};
const slideTo = i => {
  cancelAnimationFrame(raf);
  if (i < 0) { track.scrollLeft = N * track.clientWidth; i = N - 1; }
  const from = track.scrollLeft, t0 = performance.now(), ms = calm ? 1 : 1150;
  track.style.scrollSnapType = 'none';
  const step = t => {
    const p = clamp((t - t0) / ms, 0, 1), e = p < .5 ? 8 * p ** 4 : 1 - ((-2 * p + 2) ** 4) / 2;
    track.scrollLeft = from + (i * track.clientWidth - from) * e;
    if (p < 1) return raf = requestAnimationFrame(step);
    if (i === N) track.scrollLeft = 0;
    track.style.scrollSnapType = '';
  };
  raf = requestAnimationFrame(step);
};
track.addEventListener('scroll', onTrack, { passive: true });
track.addEventListener('scrollend', () => { if (track.scrollLeft >= N * track.clientWidth - 2) track.scrollLeft = 0; });
track.addEventListener('pointerdown', () => { cancelAnimationFrame(raf); track.style.scrollSnapType = ''; });
addEventListener('resize', () => { track.scrollLeft = now * track.clientWidth; onTrack(); });
track.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); slideTo(now + d); }
});
$('#next').onclick = () => slideTo(now + 1);
$('#prev').onclick = () => slideTo(now - 1);
dotBtns.forEach((b, i) => b.onclick = () => slideTo(i));
/* The filling bar under the active slide is the timer: when it ends, the next slide comes. */
dots.addEventListener('animationend', () => slideTo(now + 1));
const setAuto = on => {
  hero.classList.toggle('auto', on); hero.classList.toggle('paused', !on);
  $('#play').ariaLabel = t(on ? 'Pause slides' : 'Play slides');
};
$('#play').onclick = () => setAuto(!hero.classList.contains('auto'));
setAuto(!calm);
redraw.push(() => setAuto(hero.classList.contains('auto')));
seen(hero, v => { hero.classList.toggle('hold', !v); $('.cta').classList.toggle('past', !v); }, { threshold: .3 });
onTrack();

/* ---------- running strip: speeds up and turns with the page scroll ---------- */
const strip = $('#strip');
const setStrip = () => strip.innerHTML = ['Splash art', 'Key art', 'Characters', 'Weapon skins', 'Props', 'Icons'].map(w => `<span>${t(w)}<svg><use href="#mark"/></svg></span>`).join('').repeat(6);
setStrip();
let sx = 0, dir = -1, push = 0, lastY = scrollY, stripOn = true, third = 0;
const measure = () => third = strip.scrollWidth / 6;
redraw.push(() => { setStrip(); measure(); document.fonts?.ready.then(measure); });
measure(); document.fonts?.ready.then(measure); addEventListener('resize', measure);
seen(strip.parentNode, v => stripOn = v);
const runStrip = () => {
  if (stripOn && third) {
    push *= .93;
    sx += dir * (1.1 + push);
    sx = ((sx % third) - third) % third;
    strip.style.transform = `translate3d(${sx}px,0,0)`;
  }
  requestAnimationFrame(runStrip);
};
if (!calm) requestAnimationFrame(runStrip);

/* ---------- text that lights up while you scroll ---------- */
const splitFills = () => calm ? [] : $$('.fill').map(p => {
  p.innerHTML = p.textContent.trim().split(/\s+/).map(w => `<i>${w}</i>`).join(' ');
  return [p, $$('i', p)];
});
let fills = splitFills();
const onScroll = () => {
  const y = scrollY, d = y - lastY; lastY = y;
  if (Math.abs(d) > 1) { dir = d > 0 ? -1 : 1; push = Math.min(14, push + Math.abs(d) * .05); }
  for (const [p, ws] of fills) {
    const r = p.getBoundingClientRect(), k = clamp((innerHeight * .9 - r.top) / (innerHeight * .35 + r.height), 0, 1);
    ws.forEach((w, i) => w.style.opacity = i < k * ws.length ? 1 : .32);
  }
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
redraw.push(() => { fills = splitFills(); onScroll(); });

/* ---------- section ticks and the contact button ---------- */
const ticks = $$('.ticks a');
ticks.forEach(a => seen($(a.hash), v => {
  if (v) ticks.forEach(t => t.toggleAttribute('aria-current', t === a)); else a.removeAttribute('aria-current');
}, { rootMargin: '-45% 0px -50% 0px' }));
seen($('#contact'), v => $('.cta').classList.toggle('off', v), { threshold: .25 });

/* ---------- wall of works ---------- */
const CATS = { all: 'All', key: 'Key art', banner: 'Banners', char: 'Characters', props: 'Props and icons', world: 'Game worlds' };
const FIRST = 24;
const wall = $('#wall'), more = $('#more'), chips = $('#chips');
let cat = 'all', open = false;
wall.innerHTML = WORKS.map((w, i) => `<a href="img/full/${w.id}.webp" data-i="${i}" style="--r:${(w.w / w.h).toFixed(3)}">
  <img src="img/thumb/${w.id}.webp" alt="" loading="lazy"><span><strong></strong><em></em></span></a>`).join('');
const tiles = $$('a', wall);
const nameTiles = () => tiles.forEach((a, i) => {
  $('img', a).alt = both(WORKS[i]);
  $('strong', a).textContent = own(WORKS[i], 'title');
  $('em', a).textContent = own(WORKS[i], 'project');
});
nameTiles();
const setChips = () => chips.innerHTML = Object.entries(CATS).map(([k, v]) => `<button type="button" data-k="${k}">${t(v)}<small>${k === 'all' ? WORKS.length : WORKS.filter(w => w.cat === k).length}</small></button>`).join('');
setChips();
const visible = () => WORKS.map((w, i) => i).filter(i => cat === 'all' || WORKS[i].cat === cat);
const layout = animate => {
  const before = new Map(tiles.filter(t => !t.hidden).map(t => [t, t.getBoundingClientRect()]));
  const list = visible(), shown = new Set(open || cat !== 'all' ? list : list.slice(0, FIRST));
  tiles.forEach((t, i) => t.hidden = !shown.has(i));
  $$('button', chips).forEach(b => b.setAttribute('aria-pressed', b.dataset.k === cat));
  more.hidden = shown.size === list.length;
  more.textContent = t('Show all {n} works').replace('{n}', list.length);
  if (!animate || calm) return;
  tiles.filter(t => !t.hidden).forEach(t => {
    const a = before.get(t), b = t.getBoundingClientRect();
    if (b.top > innerHeight + 300 || b.bottom < -300) return;
    t.firstElementChild.animate(a
      ? [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }]
      : [{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
};
chips.onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.k; layout(true); } };
more.onclick = () => { open = true; layout(true); };
layout();
redraw.push(() => { nameTiles(); setChips(); layout(); });

/* ---------- viewer ---------- */
const box = $('#box'), boxImg = $('#boxImg');
let at = 0;
const view = (i, d = 0) => {
  at = i; const w = WORKS[i], list = visible();
  boxImg.src = `img/full/${w.id}.webp`; boxImg.alt = both(w);
  $('figcaption strong').textContent = own(w, 'title');
  $('figcaption span span').textContent = own(w, 'project');
  $('figcaption em').textContent = t('{a} of {n}').replace('{a}', list.indexOf(i) + 1).replace('{n}', list.length);
  if (!calm) boxImg.animate([{ opacity: 0, transform: d ? `translateX(${d * 90}px)` : 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
};
const turn = d => { const l = visible(); view(l[(l.indexOf(at) + d + l.length) % l.length], d); };
wall.onclick = e => {
  const a = e.target.closest('a');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); box.showModal(); view(+a.dataset.i);
};
$('.x', box).onclick = () => box.close();
$('.p', box).onclick = () => turn(-1);
$('.n', box).onclick = () => turn(1);
box.addEventListener('click', e => { if (e.target.tagName === 'FIGURE') box.close(); });
box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); });
let tx = 0;
box.addEventListener('touchstart', e => tx = e.touches[0].clientX, { passive: true });
box.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) turn(d < 0 ? 1 : -1); });

/* ---------- sketch to final ---------- */
const PIECES = [
  { id: 'oketrah', title: 'Oketrah', steps: ['Line art', 'Background', 'Drapery', 'Flat colour', 'Final render'] },
  { id: 'dark-elf', title: 'Dark Elf', steps: ['Values', 'Gesture', 'Line art', 'Light and setting', 'Final render'] },
];
const stage = $('#stage'), scrub = $('#scrub'), steps = $('#steps'), pieces = $('#pieces');
let layers = [], run = 0, touched = false, piece = 0;
const paint = v => {
  scrub.value = v; scrub.style.setProperty('--v', v * 25 + '%');
  const b = Math.min(3, Math.floor(v)), f = v - b;
  layers.forEach((im, k) => im.style.clipPath = k <= b ? 'none' : k === b + 1 ? `inset(0 ${(1 - f) * 100}% 0 0)` : 'inset(0 100% 0 0)');
  stage.style.setProperty('--x', f * 100 + '%');
  $('.edge').style.opacity = f > .004 && f < .996 ? 1 : 0;
  $$('button', steps).forEach((s, k) => s.classList.toggle('on', k === Math.round(v)));
  scrub.setAttribute('aria-valuetext', $$('button', steps)[Math.round(v)].textContent);
};
const glide = (to, ms) => {
  cancelAnimationFrame(run);
  const from = +scrub.value, t0 = performance.now();
  if (calm) return paint(to);
  const step = t => { const p = clamp((t - t0) / ms, 0, 1); paint(from + (to - from) * p); if (p < 1) run = requestAnimationFrame(step); };
  run = requestAnimationFrame(step);
};
const nameStages = () => {
  const p = PIECES[piece];
  layers.forEach((im, k) => im.alt = `${t(p.title)}, ${t('stage {n}').replace('{n}', k + 1)}: ${t(p.steps[k])}`);
  steps.innerHTML = p.steps.map(s => `<button type="button">${t(s)}</button>`).join('');
  $$('button', steps).forEach((b, k) => b.onclick = () => { touched = true; glide(k, 700); });
  $$('button', pieces).forEach((b, k) => { b.textContent = t(PIECES[k].title); b.setAttribute('aria-pressed', k === piece); });
};
const load = (i, v) => {
  const p = PIECES[piece = i];
  $$('img', stage).forEach(im => im.remove());
  layers = p.steps.map((s, k) => Object.assign(new Image(), { src: `img/process/${p.id}-${k}.webp`, draggable: false }));
  stage.prepend(...layers);
  nameStages();
  paint(v);
};
pieces.innerHTML = PIECES.map(() => '<button type="button"></button>').join('');
$$('button', pieces).forEach((b, i) => b.onclick = () => { touched = true; load(i, calm ? 2.5 : 0); if (!calm) glide(4, 6500); });
scrub.oninput = () => { touched = true; cancelAnimationFrame(run); paint(+scrub.value); };
const drag = e => { const r = stage.getBoundingClientRect(); touched = true; cancelAnimationFrame(run); paint(clamp((e.clientX - r.left) / r.width, 0, 1) * 4); };
stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); drag(e); });
stage.addEventListener('pointermove', e => { if (e.buttons) drag(e); });
load(0, 2.5);
redraw.push(() => { nameStages(); paint(+scrub.value); });
seen(stage, v => { if (v && !touched && !calm) { touched = true; paint(0); glide(4, 7500); } }, { threshold: .55 });

/* ---------- cards: colour on hover, or when centred on a touch screen ---------- */
const hover = matchMedia('(hover: hover)').matches;
$$('.cards article').forEach(c => {
  if (hover) { c.onpointerenter = () => c.classList.add('lit'); c.onpointerleave = () => c.classList.remove('lit'); }
  else seen(c, v => c.classList.toggle('lit', v), { rootMargin: '-35% 0px -35% 0px' });
});

/* ---------- experience: a picture follows the cursor ---------- */
const peek = $('#peek');
if (hover && !calm) $$('#jobs li').forEach(li => {
  li.onpointerenter = () => { peek.src = `img/thumb/${li.dataset.img}.webp`; peek.classList.add('on'); };
  li.onpointerleave = () => peek.classList.remove('on');
  li.onpointermove = e => peek.style.transform = `translate(${Math.min(e.clientX + 26, innerWidth - 360)}px,${clamp(e.clientY - 220, 10, innerHeight - 210)}px)`;
});

/* ---------- lighthouse: the beam uncovers the artwork and follows the cursor ---------- */
const sea = $('#sea'), beam = $('.beam', sea), glow = $('.glow', sea), eye = $('.eye', sea);
let ang = -.6, aim = null, lit = false;
const cone = (x, y, a, h) => { const L = 3000; return `polygon(${x}px ${y}px,${x + L * Math.cos(a - h)}px ${y + L * Math.sin(a - h)}px,${x + L * Math.cos(a + h)}px ${y + L * Math.sin(a + h)}px)`; };
const shine = t => {
  const s = sea.getBoundingClientRect(), e = eye.getBoundingClientRect();
  const x = e.left + e.width / 2 - s.left, y = e.top + e.height / 2 - s.top;
  const goal = aim ? Math.atan2(aim[1] - s.top - y, aim[0] - s.left - x) : calm ? -.45 : -.75 + Math.sin(t / 2300) * .95;
  ang += Math.atan2(Math.sin(goal - ang), Math.cos(goal - ang)) * (aim ? .12 : .05);
  if (calm) ang = goal;
  beam.style.clipPath = cone(x, y, ang, .3);
  glow.style.clipPath = cone(x, y, ang, .36);
  if (lit && !calm) requestAnimationFrame(shine);
};
sea.onpointermove = e => aim = [e.clientX, e.clientY];
sea.onpointerleave = () => aim = null;
seen(sea, v => { const start = v && !lit; lit = v; if (start) requestAnimationFrame(shine); });

/* ---------- contacts ---------- */
$('#copy').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('kuimovjob@gmail.com'); b.textContent = t('Email copied'); }
  catch { getSelection().selectAllChildren($('.mail')); b.textContent = t('Press Ctrl+C to copy'); }
  setTimeout(() => b.textContent = t('Copy email'), 2400);
};
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' });
const tick = () => $('#clock').textContent = time.format(new Date());
tick(); setInterval(tick, 15000);
$('#year').textContent = new Date().getFullYear();
}
