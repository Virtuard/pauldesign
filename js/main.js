{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seen = (el, fn, o) => new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), o).observe(el);

/* ---------- content ----------
   Everything the owner edits is in js/content.js; the fixed words of the interface are in index.html (English) and js/ru.js.
   Inside the admin page's preview the unsaved draft is shown instead, with pictures that are not uploaded yet. */
let S = SITE, local = {};
if (/[?&]preview\b/.test(location.search)) try { if (parent !== window && parent.DRAFT) { S = parent.DRAFT; local = parent.LOCAL; } } catch {}
const pic = p => local[p] || '/' + p;
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const web = u => /^(https?:|mailto:|tel:)/i.test(u) ? u : 'https://' + u;
const icon = k => `<svg viewBox="0 0 24 24"><path d="${ICONS[k] || ICONS.link}"/></svg>`;

/* ---------- language ----------
   English is at /, Russian at /ru/. At / the visitor's last choice counts, then the browser language;
   search engines always get English there. Old links ending in #ru or ?lang=ru still work. */
const asked = (location.hash.match(/^#(en|ru)$/) || location.search.match(/[?&]lang=(en|ru)\b/) || [])[1];
let saved = null; try { saved = localStorage.getItem('lang'); } catch {}
const bot = /bot|crawl|spider/i.test(navigator.userAgent);
let lang = asked || (location.pathname.startsWith('/ru/') || !bot && (saved || navigator.language).slice(0, 2).toLowerCase() === 'ru' ? 'ru' : 'en');
const setAddress = () => { if (S === SITE) history.replaceState(null, '', (lang === 'ru' ? '/ru/' : '/') + (/^#(en|ru)$/.test(location.hash) ? '' : location.hash)); };
setAddress();
const t = s => lang === 'ru' ? RU[s] ?? s : s;                       // interface text
const L = o => o[lang] || o.en;                                       // edited text
const both = o => [L(o.title), o.cat && L(S.cats[o.cat]).toLowerCase(), L(o.project)].filter(Boolean).join(', ');
const redraw = [];                                                    // what to run again when the language changes

const mails = [{ icon: 'mail', url: 'mailto:' + S.contact.email, label: { en: 'Email', ru: 'Почта' } }];
$('#social').innerHTML = [...S.links, ...mails].map((l, i) => `<a style="--i:${i}" href="${esc(web(l.url))}" ${l.icon === 'mail' ? '' : 'target="_blank" rel="noopener"'}><span class="roll">${icon(l.icon)}${icon(l.icon)}</span><b></b></a>`).join('');
$('#links').innerHTML = S.links.map(l => `<li><a href="${esc(web(l.url))}" target="_blank" rel="noopener">${icon(l.icon)}<span></span><svg><use href="#out"/></svg></a></li>`).join('');
$('.mail').textContent = S.contact.email; $('.mail').href = 'mailto:' + S.contact.email;
$('#cards').innerHTML = S.cards.map(c => `<article><figure><img src="${esc(pic(`img/cards/${c.img}.webp`))}" alt="" loading="lazy"></figure><h3></h3><p></p></article>`).join('');
$('#jobs').innerHTML = S.jobs.map(() => '<li><time></time><h3></h3><p></p></li>').join('');

const h1 = $('h1');
const fitName = () => {                                               // the name always fills the width of the page
  h1.style.fontSize = '100px'; const r = document.createRange(); r.selectNodeContents(h1);
  const w = r.getBoundingClientRect().width / 100; h1.style.fontSize = '';
  if (w) h1.style.setProperty('--fit', (98.4 / w).toFixed(2));
};
const fixed = [...$$('[data-t]').map(el => [el, 'textContent', el.textContent.trim()]),
  ...$$('[aria-label]:not(#play, #lang a)').map(el => [el, 'ariaLabel', el.ariaLabel])];
const setFixed = () => {
  document.documentElement.lang = lang; document.title = L(S.title); $('meta[name=description]').content = L(S.description);
  fixed.forEach(([el, k, s]) => el[k] = t(s));
  $$('[data-c]').forEach(el => el.textContent = L(el.dataset.c.split('.').reduce((o, k) => o[k], S)));
  $$('#social a').forEach((a, i) => { a.lastElementChild.textContent = a.ariaLabel = L((S.links[i] || mails[0]).label); });
  $$('#links span').forEach((s, i) => s.textContent = L(S.links[i].label));
  $$('#cards article').forEach((a, i) => { const c = S.cards[i]; $('img', a).alt = L(c.alt); $('h3', a).textContent = L(c.title); $('p', a).textContent = L(c.text); });
  $$('#jobs li').forEach((li, i) => { const j = S.jobs[i]; $('time', li).textContent = L(j.time); $('h3', li).textContent = L(j.title); $('p', li).textContent = L(j.text); });
  $$('#lang a').forEach(b => b.toggleAttribute('aria-current', b.dataset.l === lang));
  fitName();
};
setFixed(); redraw.push(setFixed); document.fonts?.ready.then(fitName); document.fonts?.addEventListener('loadingdone', fitName);
$('#lang').onclick = e => {
  const b = e.target.closest('a'); if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); if (b.dataset.l === lang) return;
  lang = b.dataset.l; try { localStorage.setItem('lang', lang); } catch {}
  setAddress();
  redraw.forEach(f => f());
};

/* ---------- hero slides ----------
   accent = colour the whole site takes while this slide is on screen
   pos    = which part of the picture stays visible when it is cropped */
const SLIDES = S.slides;
const N = SLIDES.length, hero = $('#top'), track = $('#track'), dots = $('#dots');
track.innerHTML = [...SLIDES, SLIDES[0]].map((s, i) => `<div class="slide" ${i === N ? 'aria-hidden="true"' : ''}>
  <img style="--pos:${esc(s.pos)}" src="${esc(pic(`img/hero/${s.img}.webp`))}" srcset="${esc(pic(`img/hero/${s.img}-m.webp`))} 1300w, ${esc(pic(`img/hero/${s.img}.webp`))} 2400w" sizes="(max-width:760px) 130vh, 100vw"
  ${i ? 'loading="lazy"' : 'fetchpriority="high"'} draggable="false"></div>`).join('');
dots.innerHTML = SLIDES.map(() => '<button type="button"><i></i></button>').join('');
const slides = $$('.slide', track), pics = slides.map(s => $('img', s)), dotBtns = $$('button', dots);
let now = -1, raf = 0;

const nameSlides = () => {
  pics.forEach((im, k) => im.alt = both(SLIDES[k % N]));
  dotBtns.forEach((b, k) => b.ariaLabel = `${t('Show')} ${L(SLIDES[k].title)}`);
  if (now < 0) return;
  $('#cap strong').textContent = L(SLIDES[now].title);
  $('#cap span').textContent = L(SLIDES[now].project);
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
const setStrip = () => strip.innerHTML = S.strip.map(w => `<span>${esc(L(w))}<svg><use href="#mark"/></svg></span>`).join('').repeat(6);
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
const CATS = S.cats, WORKS = S.works;
const FIRST = 24;
const wall = $('#wall'), more = $('#more'), chips = $('#chips');
let cat = 'all', open = false;
wall.innerHTML = WORKS.map((w, i) => `<a href="${esc(pic(`img/full/${w.img}.webp`))}" data-i="${i}" style="--r:${(w.w / w.h).toFixed(3)}">
  <img src="${esc(pic(`img/thumb/${w.img}.webp`))}" alt="" loading="lazy"><span><strong></strong><em></em></span></a>`).join('');
const tiles = $$('a', wall);
const nameTiles = () => tiles.forEach((a, i) => {
  $('img', a).alt = both(WORKS[i]);
  $('strong', a).textContent = L(WORKS[i].title);
  $('em', a).textContent = L(WORKS[i].project);
});
nameTiles();
const setChips = () => chips.innerHTML = Object.entries(CATS).filter(([k]) => k === 'all' || WORKS.some(w => w.cat === k)).map(([k, v]) => `<button type="button" data-k="${k}">${esc(L(v))}<small>${k === 'all' ? WORKS.length : WORKS.filter(w => w.cat === k).length}</small></button>`).join('');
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
  boxImg.src = pic(`img/full/${w.img}.webp`); boxImg.alt = both(w);
  $('figcaption strong').textContent = L(w.title);
  $('figcaption span span').textContent = L(w.project);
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
const PIECES = S.pieces;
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
  layers.forEach((im, k) => im.alt = `${L(p.title)}, ${t('stage {n}').replace('{n}', k + 1)}: ${L(p.steps[k].label)}`);
  steps.innerHTML = p.steps.map(s => `<button type="button">${esc(L(s.label))}</button>`).join('');
  $$('button', steps).forEach((b, k) => b.onclick = () => { touched = true; glide(k, 700); });
  $$('button', pieces).forEach((b, k) => { b.textContent = L(PIECES[k].title); b.setAttribute('aria-pressed', k === piece); });
};
const load = (i, v) => {
  const p = PIECES[piece = i];
  $$('img', stage).forEach(im => im.remove());
  layers = p.steps.map((s, k) => Object.assign(new Image(), { src: pic(`img/process/${s.img}.webp`), draggable: false }));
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
if (hover && !calm) $$('#jobs li').forEach((li, i) => {
  if (!S.jobs[i].img) return;
  li.onpointerenter = () => { peek.src = pic(`img/thumb/${S.jobs[i].img}.webp`); peek.classList.add('on'); };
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

/* ---------- contacts ----------
   The form sends nothing by itself: it opens WhatsApp or the mail app with the message written. */
const phone = (S.contact.whatsapp || '').replace(/\D/g, '');
$('#wa').hidden = !phone; $('#wa path').setAttribute('d', ICONS.whatsapp);
$('#ask').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements, text = [f.text.value.trim(), f.name.value.trim(), 'pauldesign.art'].filter(Boolean).join('\n\n');
  if (phone && e.submitter?.value !== 'mail') return window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  location.href = `mailto:${S.contact.email}?subject=${encodeURIComponent(t('Message from the website'))}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`;
};
$('#copy').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(S.contact.email); b.textContent = t('Email copied'); }
  catch { getSelection().selectAllChildren($('.mail')); b.textContent = t('Press Ctrl+C to copy'); }
  setTimeout(() => b.textContent = t('Copy email'), 2400);
};
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: S.contact.tz });
const tick = () => $('#clock').textContent = time.format(new Date());
tick(); setInterval(tick, 15000);
$('#year').textContent = new Date().getFullYear();
}
