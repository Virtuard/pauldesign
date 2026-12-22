/* Admin page. It loads js/content.js through the saving service, edits it in the browser and sends it back.
   Nothing changes on the site until "Publish". DRAFT and LOCAL are read by the site inside the preview. */
{
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.flat(9).filter(k => k != null && k !== false)); return n; };
let ui = 'en'; try { ui = localStorage.getItem('admin-lang') || (/^ru/i.test(navigator.language) ? 'ru' : 'en'); } catch {}
const tr = (en, ru) => ui === 'ru' ? ru : en;

let token = null, email = ''; try { token = sessionStorage.getItem('admin-token'); email = sessionStorage.getItem('admin-email') || ''; } catch {}
const keep = (t, m = email) => { token = t; email = m; try { t ? (sessionStorage.setItem('admin-token', t), sessionStorage.setItem('admin-email', m)) : sessionStorage.clear(); } catch {} };
let S = null, base = '', rev = '', tab = 'works', busy = false, failed = '';
const files = new Map();                       // path -> picture waiting to be uploaded
window.LOCAL = {};                             // path -> address of that picture on this computer

/* ---------- service ---------- */
const WORDS = () => ({
  wrong: tr('The email or password is not right.', 'Неверная почта или пароль.'),
  'too-many': tr('Too many attempts. Wait 15 minutes and try again.', 'Слишком много попыток. Подождите 15 минут и попробуйте снова.'),
  'signed-out': tr('Your session has ended. Sign in again; your changes are still here.', 'Сеанс завершён. Войдите снова, ваши изменения сохранены на этой странице.'),
  changed: tr('The site was changed from another window. Copy your texts, reload this page and make the change again.', 'Сайт изменили в другом окне. Скопируйте свои тексты, обновите страницу и внесите изменение снова.'),
  invalid: tr('Something in the form is missing or not valid.', 'Что-то не заполнено или указано неверно.'),
  'too-big': tr('This picture is too large.', 'Эта картинка слишком большая.'),
  token: tr('The site\'s access to GitHub has expired and needs to be renewed.', 'Доступ сайта к GitHub истёк, его нужно обновить.'),
  offline: tr('No connection to the saving service. Check the internet and try again.', 'Нет связи с сервисом сохранения. Проверьте интернет и попробуйте снова.'),
});
const say = e => WORDS()[e.message] || tr('It did not work. Try again in a minute.', 'Не получилось. Попробуйте ещё раз через минуту.');
const call = async (method, path, body) => {
  let r;
  try { r = await fetch(API + path, { method, body: body && JSON.stringify(body), headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) } }); }
  catch { throw Error('offline'); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (j.error === 'signed-out') { keep(null, email); login(say(Error('signed-out'))); }
  throw Error(j.error || 'server');
};
const derive = async (mail, password) => {     // the password itself never leaves the browser
  const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: enc.encode('pauldesign.art/admin:' + mail.trim().toLowerCase()) }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
};

/* ---------- sign in ---------- */
const form = $('#login');
const login = (message = '') => {
  $('#edit').close(); $('#preview').close(); $('#app').hidden = true; form.hidden = false;
  const [a, b] = form.querySelectorAll('label span');
  $('h1', form).textContent = tr('Site admin', 'Управление сайтом'); a.textContent = tr('Email', 'Почта'); b.textContent = tr('Password', 'Пароль');
  $('button', form).textContent = tr('Sign in', 'Войти'); $('.error', form).textContent = message;
  if (!API) { $('.error', form).textContent = tr('The admin page is not connected yet.', 'Страница управления ещё не подключена.'); $('button', form).disabled = true; return; }
  form.email.value ||= email; (form.email.value ? form.password : form.email).focus();
};
form.onsubmit = async e => {
  e.preventDefault(); const b = $('button', form), err = $('.error', form); b.disabled = true; err.textContent = '';
  try {
    const mail = form.email.value.trim().toLowerCase(), r = await call('POST', '/login', { email: mail, key: await derive(mail, form.password.value) });
    keep(r.token, mail); form.password.value = ''; await start();
  } catch (x) { err.textContent = say(x); }
  b.disabled = false;
};
const start = async () => {
  if (!S) { const c = await call('GET', '/content'); rev = c.rev; S = JSON.parse(c.file.slice(c.file.indexOf('{'), c.file.lastIndexOf('}') + 1)); base = JSON.stringify(S); }
  failed = ''; form.hidden = true; $('#app').hidden = false; draw();
};

/* ---------- pictures ---------- */
const src = p => LOCAL[p] || '../' + p;
const PATHS = {
  works: w => [`img/full/${w.img}.webp`, `img/thumb/${w.img}.webp`], slides: s => [`img/hero/${s.img}.webp`, `img/hero/${s.img}-m.webp`],
  steps: s => [`img/process/${s.img}.webp`], cards: c => [`img/cards/${c.img}.webp`],
};
const used = c => new Set([...c.works.flatMap(PATHS.works), ...c.slides.flatMap(PATHS.slides), ...c.pieces.flatMap(p => p.steps.flatMap(PATHS.steps)), ...c.cards.flatMap(PATHS.cards)]);
const MAKE = { works: [[2000, 1500, .82], [1100, 520, .78]], slides: [[2400, 1600, .8], [1300, 900, .78]], steps: [[1800, 1200, .78]], cards: [[1000, 1000, .84]] };
const newName = s => (s.toLowerCase().replace(/\.[a-z]+$/, '').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'work') + '-' + Math.random().toString(36).slice(2, 7);
const shrink = async (bmp, w, h, q, clear) => {
  const k = Math.min(w / bmp.width, h / bmp.height, 1), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
  if (!clear) { x.fillStyle = '#101012'; x.fillRect(0, 0, c.width, c.height); }
  x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
  const as = t => new Promise(r => c.toBlob(r, t, q)); let b = await as('image/webp');
  if (b.type !== 'image/webp') b = await as(clear ? 'image/png' : 'image/jpeg');   // Safari cannot write WebP; browsers recognise the real format when they show it
  return { b, w: c.width, h: c.height };
};
const take = async (kind, file) => {           // makes every size the site needs, returns { img, w, h, bmp }
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw Error(tr(`"${file.name}" cannot be opened as a picture. Use JPG, PNG or WebP.`, `Не удалось открыть «${file.name}» как картинку. Подойдут JPG, PNG или WebP.`)); }
  const img = newName(file.name), out = []; for (const m of MAKE[kind]) out.push(await shrink(bmp, ...m, kind === 'cards'));
  PATHS[kind]({ img }).forEach((p, i) => { files.set(p, out[i].b); LOCAL[p] = URL.createObjectURL(out[i].b); });
  return { img, w: out[0].w, h: out[0].h, bmp };
};
const accent = bmp => {                        // a light colour in the main hue of the picture, readable under black text
  const c = el('canvas', { width: 48, height: 48 }), x = c.getContext('2d'), bins = Array(24).fill(0); x.drawImage(bmp, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], M = Math.max(r, g, b), m = Math.min(r, g, b), s = M - m; if (s < 25) continue; const h = M === r ? (g - b) / s + 6 : M === g ? (b - r) / s + 2 : (r - g) / s + 4; bins[Math.floor(h % 6 * 4)] += s * s; }
  const H = bins.indexOf(Math.max(...bins)) * 15 + 7, f = n => { const k = (n + H / 30) % 12; return Math.round(255 * (.72 - .28 * .9 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
const pick = (label, on, multiple, main) => {
  const i = el('input', { type: 'file', accept: 'image/*', multiple: !!multiple }), s = el('span', { textContent: label }), box = el('label', { className: 'pick' + (main ? ' main' : '') }, s, i);
  i.onchange = async () => { const list = [...i.files]; i.value = ''; if (!list.length) return; i.disabled = true; s.textContent = tr('Preparing…', 'Подготовка…'); try { await on(list); } catch (e) { alert(e.message); } i.disabled = false; s.textContent = label; };
  return box;
};

/* ---------- fields ---------- */
const input = (o, k, props = {}) => { const n = el(props.area ? 'textarea' : 'input', { value: o[k] ?? '', ...props }); n.oninput = () => { o[k] = n.value; mark(); }; return n; };
const field = (name, node) => el('label', {}, el('span', { textContent: name }), node);
const one = (name, o, k, props) => field(name, input(o, k, props));
const two = (name, o, k, props = {}) => { o[k] ||= { en: '', ru: '' }; return el('div', { className: 'pair' }, field(name + ' · EN', input(o[k], 'en', { lang: 'en', ...props })), field(name + ' · RU', input(o[k], 'ru', { lang: 'ru', ...props, required: false }))); };
const choose = (name, o, k, options) => { const n = el('select', {}, options.map(([v, t]) => el('option', { value: v, textContent: t, selected: v === (o[k] ?? '') }))); n.onchange = () => { o[k] = n.value; mark(); }; return field(name, n); };
const block = (title, ...kids) => el('section', { className: 'block' }, el('h2', { textContent: title }), kids);
const top = (title, hint, ...acts) => el('header', { className: 'top' }, el('h1', { textContent: title }), ...acts, hint && el('p', { className: 'hint', textContent: hint }));
const button = (text, on, cls = '') => el('button', { type: 'button', textContent: text, className: cls, onclick: on });
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICONS[k] || ICONS.link); s.append(p); return s; };
const L = o => o?.[ui] || o?.en || '';

/* A list whose items open in a dialog and can be dragged into another order. */
const items = (list, cls, show, open) => el('div', { className: cls }, list.map((it, i) => {
  const { img, svg, title, sub } = show(it), n = el('div', { className: 'item', draggable: true },
    el('button', { type: 'button', onclick: () => open(i) }, img && el('img', { src: src(img), alt: '', loading: 'lazy' }), svg && icon(svg), el('span', { className: 'cap' }, el('b', { textContent: title || '—' }), el('small', { textContent: sub || '' }))));
  n.ondragstart = e => { e.dataTransfer.setData('text/plain', i); e.dataTransfer.effectAllowed = 'move'; n.classList.add('drag'); };
  n.ondragend = () => n.classList.remove('drag');
  n.ondragover = e => { e.preventDefault(); n.classList.add('over'); }; n.ondragleave = () => n.classList.remove('over');
  n.ondrop = e => { e.preventDefault(); const from = parseInt(e.dataTransfer.getData('text/plain')); if (list[from] && from !== i) list.splice(i, 0, list.splice(from, 1)[0]); draw(); };
  return n;
}));
const edit = (title, list, i, fresh, build, { min = 0, gone } = {}) => {
  const box = $('#edit'), f = $('form', box), isNew = i == null, it = structuredClone(isNew ? fresh : list[i]), n = list.length + (isNew ? 1 : 0), place = { at: String(isNew ? n - 1 : i) };
  const paint = () => {
    const y = box.scrollTop;
    f.replaceChildren(el('h2', { textContent: title }), ...build(it, paint).filter(Boolean),
      n > 1 ? choose(tr('Position in the list', 'Место в списке'), place, 'at', Array.from({ length: n }, (_, k) => [String(k), String(k + 1)])) : '',
      el('div', { className: 'acts' },
        !isNew && button(tr('Delete', 'Удалить'), () => {
          if (list.length <= min) return alert(tr(`At least ${min} must stay here.`, `Здесь должно остаться хотя бы ${min}.`));
          if (confirm(tr('Delete this item? The site changes only after you publish.', 'Удалить? Сайт изменится только после публикации.'))) { list.splice(i, 1); gone?.(it); box.close(); draw(); }
        }, 'danger') || '',
        button(tr('Cancel', 'Отмена'), () => box.close()), el('button', { className: 'main', textContent: tr('Done', 'Готово') })));
    box.scrollTop = y;
  };
  f.onsubmit = () => { if (!isNew) list.splice(i, 1); list.splice(+place.at, 0, it); draw(); };
  paint(); box.showModal(); box.scrollTop = 0;
};
const shot = (p, it) => {                      // picture; with "it" a click chooses the part that must stay visible
  const im = el('img', { src: src(p), alt: '' }), box = el('div', { className: 'shot' + (it ? ' aim' : '') }, im); if (!it) return box;
  const dot = el('i'), put = () => { [dot.style.left, dot.style.top] = it.pos.split(' '); }; put(); box.append(dot);
  box.onclick = e => { const r = im.getBoundingClientRect(); it.pos = `${Math.round((e.clientX - r.left) / r.width * 100)}% ${Math.round((e.clientY - r.top) / r.height * 100)}%`; put(); mark(); };
  return box;
};
const need = { required: true };

/* ---------- sections ---------- */
const openWork = i => edit(tr('Artwork', 'Работа'), S.works, i, null, (w, again) => [
  shot(`img/full/${w.img}.webp`), pick(tr('Replace picture', 'Заменить картинку'), async ([f]) => { const n = await take('works', f); Object.assign(w, { img: n.img, w: n.w, h: n.h }); again(); }),
  two(tr('Title', 'Название'), w, 'title', need), two(tr('Project', 'Проект'), w, 'project'),
  choose(tr('Category', 'Категория'), w, 'cat', Object.entries(S.cats).filter(([k]) => k !== 'all').map(([k, v]) => [k, L(v)])),
], { min: 1, gone: w => S.jobs.forEach(j => { if (j.img === w.img) j.img = ''; }) });
const openSlide = (i, fresh) => edit(tr('First screen picture', 'Картинка первого экрана'), S.slides, i, fresh, (s, again) => [
  el('div', { className: 'field' }, el('span', { textContent: tr('Click the part that must stay visible on narrow screens', 'Нажмите на часть, которая должна быть видна на узких экранах') }), shot(`img/hero/${s.img}.webp`, s)),
  pick(tr('Replace picture', 'Заменить картинку'), async ([f]) => { const n = await take('slides', f); Object.assign(s, { img: n.img, accent: accent(n.bmp) }); again(); }),
  two(tr('Title', 'Название'), s, 'title', need), two(tr('Project', 'Проект'), s, 'project'),
  one(tr('Colour of the site while this picture is shown', 'Цвет сайта, пока видна эта картинка'), s, 'accent', { type: 'color' }),
], { min: 1 });
const openPiece = (i, fresh) => edit(tr('Sketch to final', 'От эскиза до финала'), S.pieces, i, fresh, (p, again) => [
  two(tr('Title', 'Название'), p, 'title', need),
  el('div', { className: 'stages' }, p.steps.map((s, k) => el('div', {},
    el('div', { className: 'field' }, el('img', { src: src(`img/process/${s.img}.webp`), alt: '' }), pick(tr('Replace', 'Заменить'), async ([f]) => { s.img = (await take('steps', f)).img; again(); })),
    two(tr(`Stage ${k + 1}`, `Этап ${k + 1}`), s, 'label', need)))),
], { min: 1 });
const openCard = i => edit(tr('Service', 'Услуга'), S.cards, i, null, (c, again) => [
  shot(`img/cards/${c.img}.webp`), pick(tr('Replace picture', 'Заменить картинку'), async ([f]) => { c.img = (await take('cards', f)).img; again(); }),
  two(tr('Title', 'Название'), c, 'title', need), two(tr('Text', 'Текст'), c, 'text', { area: true }), two(tr('What the picture shows (for screen readers)', 'Что на картинке (для программ чтения)'), c, 'alt'),
], { min: 1 });
const openJob = (i, fresh) => edit(tr('Job', 'Место работы'), S.jobs, i, fresh, j => [
  two(tr('Years', 'Годы'), j, 'time'), two(tr('Company', 'Компания'), j, 'title', need), two(tr('What you did', 'Что делали'), j, 'text', { area: true }),
  choose(tr('Picture shown on hover', 'Картинка при наведении'), j, 'img', [['', tr('None', 'Нет')], ...S.works.map(w => [w.img, `${L(w.title)} (${L(w.project)})`])]),
]);
const openLink = (i, fresh) => edit(tr('Link', 'Ссылка'), S.links, i, fresh, l => [
  choose(tr('Icon', 'Иконка'), l, 'icon', Object.keys(ICONS).filter(k => k !== 'mail').map(k => [k, k === 'link' ? tr('other site', 'другой сайт') : k])),
  one(tr('Address', 'Адрес'), l, 'url', { required: true, type: 'url', placeholder: 'https://' }), two(tr('Name', 'Название'), l, 'label', need),
]);
const both = (en, ru) => ({ en, ru });

const TABS = {
  works: { name: () => tr('Works', 'Работы'), draw: () => [
    top(tr('Works', 'Работы'), tr('Drag to change the order, or open a work and choose its position. The first 24 are shown at once, the rest after "Show all".', 'Перетаскивайте, чтобы изменить порядок, или откройте работу и выберите место. Первые 24 видны сразу, остальные по кнопке «Показать все».'),
      pick(tr('Add pictures', 'Добавить картинки'), async list => {
        const add = []; for (const f of list) { const n = await take('works', f), name = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(); add.push({ img: n.img, title: both(name, ''), project: both('', ''), cat: 'key', w: n.w, h: n.h }); }
        S.works.unshift(...add); draw(); if (add.length === 1) openWork(0);
      }, true, true)),
    items(S.works, 'grid', w => ({ img: `img/thumb/${w.img}.webp`, title: L(w.title), sub: [L(S.cats[w.cat]), L(w.project)].filter(Boolean).join(', ') }), openWork)] },
  slides: { name: () => tr('First screen', 'Первый экран'), draw: () => [
    top(tr('First screen', 'Первый экран'), tr('Large pictures that change by themselves. Best at least 2400 pixels wide.', 'Большие картинки, которые сменяют друг друга. Лучше шириной от 2400 пикселей.'),
      pick(tr('Add picture', 'Добавить картинку'), async ([f]) => { const n = await take('slides', f); openSlide(null, { img: n.img, title: both('', ''), project: both('', ''), accent: accent(n.bmp), pos: '50% 30%' }); }, false, true)),
    items(S.slides, 'grid', s => ({ img: `img/hero/${s.img}-m.webp`, title: L(s.title), sub: L(s.project) }), openSlide)] },
  process: { name: () => tr('Sketch to final', 'От эскиза до финала'), draw: () => [
    top(tr('Sketch to final', 'От эскиза до финала'), tr('Each piece has 5 stages, from the first sketch to the final. Use pictures of the same size.', 'У каждой работы 5 этапов, от первого эскиза до финала. Картинки должны быть одного размера.'),
      pick(tr('Add piece: choose 5 pictures', 'Добавить: выберите 5 картинок'), async list => {
        if (list.length !== 5) throw Error(tr('Choose exactly 5 pictures at once.', 'Выберите сразу ровно 5 картинок.'));
        const steps = []; for (const f of list.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))) steps.push({ img: (await take('steps', f)).img, label: both('', '') });
        openPiece(null, { title: both('', ''), steps });
      }, true, true)),
    items(S.pieces, 'grid', p => ({ img: `img/process/${p.steps[4].img}.webp`, title: L(p.title), sub: p.steps.map(s => L(s.label)).join(', ') }), openPiece)] },
  texts: { name: () => tr('Texts', 'Тексты'), draw: () => [
    top(tr('Texts', 'Тексты'), tr('An empty Russian field shows the English text.', 'Если русское поле пустое, показывается английский текст.')),
    block(tr('Main', 'Главное'), two(tr('Name', 'Имя'), S, 'name', need), two(tr('Introduction', 'Вступление'), S, 'intro', { area: true }), two(tr('About the work', 'О работе'), S, 'about', { area: true })),
    block(tr('Section titles', 'Заголовки разделов'), Object.entries(S.headings).map(([k]) => two({ work: tr('Works', 'Работы'), process: tr('Sketch to final', 'От эскиза до финала'), about: tr('Services', 'Услуги'), jobs: tr('Experience', 'Опыт'), contact: tr('Contacts', 'Контакты') }[k], S.headings, k))),
    block(tr('Categories of works', 'Категории работ'), Object.keys(S.cats).map(k => two(S.cats[k].en, S.cats, k, need))),
    block(tr('Running strip', 'Бегущая строка'), S.strip.map((w, i) => two(tr(`Word ${i + 1}`, `Слово ${i + 1}`), S.strip, i)),
      el('div', { className: 'acts' }, button(tr('Add word', 'Добавить слово'), () => { S.strip.push(both('', '')); draw(); }), S.strip.length > 1 && button(tr('Remove last', 'Убрать последнее'), () => { S.strip.pop(); draw(); }) || '')),
    block(tr('Search engines and link previews', 'Поиск и превью ссылок'), two(tr('Page title', 'Заголовок страницы'), S, 'title', need), two(tr('Description', 'Описание'), S, 'description', { area: true })),
    block(tr('Bottom of the page', 'Низ страницы'), two(tr('Note', 'Примечание'), S, 'note'))] },
  cards: { name: () => tr('Services', 'Услуги'), draw: () => [
    top(tr('Services', 'Услуги'), '', pick(tr('Add service: choose a picture', 'Добавить: выберите картинку'), async ([f]) => { const n = await take('cards', f); S.cards.push({ img: n.img, alt: both('', ''), title: both('', ''), text: both('', '') }); draw(); openCard(S.cards.length - 1); }, false, true)),
    items(S.cards, 'grid', c => ({ img: `img/cards/${c.img}.webp`, title: L(c.title), sub: L(c.text) }), openCard)] },
  jobs: { name: () => tr('Experience', 'Опыт'), draw: () => [
    top(tr('Experience', 'Опыт'), '', button(tr('Add job', 'Добавить место работы'), () => openJob(null, { img: '', time: both('', ''), title: both('', ''), text: both('', '') }), 'main')),
    items(S.jobs, 'rows', j => ({ title: L(j.title), sub: [L(j.time), L(j.text)].filter(Boolean).join(', ') }), openJob)] },
  contact: { name: () => tr('Contacts and links', 'Контакты и ссылки'), draw: () => [
    top(tr('Contacts and links', 'Контакты и ссылки'), tr('The links appear in the left bar and in the contacts section.', 'Ссылки показаны в левой панели и в разделе контактов.'), button(tr('Add link', 'Добавить ссылку'), () => openLink(null, { icon: 'link', url: '', label: both('', '') }), 'main')),
    items(S.links, 'rows', l => ({ svg: l.icon, title: L(l.label), sub: l.url }), openLink),
    block(tr('Contacts', 'Контакты'), one(tr('Email', 'Почта'), S.contact, 'email', { type: 'email', required: true }), one(tr('WhatsApp number for the contact form, empty = no WhatsApp button', 'Номер WhatsApp для формы, пусто = без кнопки WhatsApp'), S.contact, 'whatsapp', { type: 'tel', placeholder: '+62 812 3456 7890' }), two(tr('Text', 'Текст'), S.contact, 'text', { area: true }),
      two(tr('Place, shown after the clock', 'Место, после часов'), S.contact, 'city'), choose(tr('Time zone of the clock', 'Часовой пояс часов'), S.contact, 'tz', [...new Set([S.contact.tz, ...Intl.supportedValuesOf('timeZone')])].map(z => [z, z.replace(/_/g, ' ')])))] },
  account: { name: () => tr('Email and password', 'Почта и пароль'), draw: () => {
    const o = { now: '', email, next: '', again: '' }, note = el('p', { role: 'status' }), pass = { type: 'password', required: true };
    const f = el('form', { className: 'block' }, one(tr('Current password', 'Текущий пароль'), o, 'now', { ...pass, autocomplete: 'current-password' }), one(tr('Email for signing in', 'Почта для входа'), o, 'email', { type: 'email', required: true, autocomplete: 'username' }),
      one(tr('New password, at least 12 characters', 'Новый пароль, не меньше 12 символов'), o, 'next', { ...pass, minLength: 12, autocomplete: 'new-password' }), one(tr('New password again', 'Новый пароль ещё раз'), o, 'again', { ...pass, autocomplete: 'new-password' }), note, el('button', { className: 'main', textContent: tr('Change', 'Изменить') }));
    f.onsubmit = async e => {
      e.preventDefault(); if (o.next !== o.again) return note.textContent = tr('The two new passwords are different.', 'Новые пароли не совпадают.');
      const b = $('button', f); b.disabled = true; note.textContent = '';
      try { const mail = o.email.trim().toLowerCase(), r = await call('POST', '/account', { current: await derive(email, o.now), email: mail, key: await derive(mail, o.next) }); keep(r.token, mail); f.reset(); note.textContent = tr('Changed. Use the new email and password from now on.', 'Готово. Теперь входите с новой почтой и паролем.'); }
      catch (x) { note.textContent = x.message === 'wrong' ? tr('The current password is not right.', 'Текущий пароль неверный.') : say(x); }
      b.disabled = false;
    };
    return [top(tr('Email and password', 'Почта и пароль'), tr('These are only for this admin page.', 'Только для входа на эту страницу.')), f];
  } },
};

/* ---------- frame ---------- */
const dirty = () => JSON.stringify(S) !== base;
let done = '';
const mark = () => {
  const d = dirty(), bar = $('#bar'); if (d) done = '';
  bar.className = 'bar' + (failed ? ' fail' : d ? ' dirty' : done ? ' done' : '');
  $('#state').textContent = busy || failed || (d ? tr('You have changes that are not on the site yet.', 'Есть изменения, которых ещё нет на сайте.') : done || tr('Everything is saved.', 'Всё сохранено.'));
  $('#save').disabled = $('#undo').disabled = !d || !!busy; $('#look').disabled = !!busy;
};
const go = k => { tab = k; draw(); scrollTo(0, 0); $('#view').focus({ preventScroll: true }); };
const draw = () => {
  document.documentElement.lang = ui; document.title = tr('Site admin', 'Управление сайтом');
  const nav = Object.entries(TABS).map(([k, t]) => { const b = button(t.name(), () => go(k)); if (k === tab) b.setAttribute('aria-current', 'page'); return b; });
  $('#nav').replaceChildren(...nav, el('div', { className: 'foot' }, button(ui === 'ru' ? 'English' : 'Русский', () => { ui = ui === 'ru' ? 'en' : 'ru'; try { localStorage.setItem('admin-lang', ui); } catch {} draw(); }),
    button(tr('Sign out', 'Выйти'), () => { if (dirty() && !confirm(tr('Sign out and lose the unpublished changes?', 'Выйти и потерять неопубликованные изменения?'))) return; keep(null, ''); S = null; form.reset(); login(); })));
  $('#view').replaceChildren(...TABS[tab].draw());
  $('#undo').textContent = tr('Discard', 'Отменить'); $('#look').textContent = tr('Preview', 'Просмотр'); $('#save').textContent = tr('Publish', 'Опубликовать');
  mark();
};
$('#undo').onclick = () => { if (confirm(tr('Discard all changes since the last publish?', 'Отменить все изменения после последней публикации?'))) { S = JSON.parse(base); failed = ''; draw(); } };
$('#look').onclick = () => {
  window.DRAFT = S; const box = $('#preview'); $('p', box).textContent = tr('Preview: visitors do not see this yet', 'Просмотр: посетители этого ещё не видят');
  const x = $('button', box); x.textContent = tr('Close', 'Закрыть'); x.onclick = () => box.close(); $('iframe', box).src = '../?preview=1&lang=' + ui; box.showModal();
};
$('#preview').onclose = () => $('#preview iframe').src = 'about:blank';

const missing = () => {
  const bad = (list, name) => list.map((x, i) => x.title.en.trim() ? '' : `${name} ${i + 1}`).filter(Boolean);
  return [!S.name.en.trim() && tr('Name', 'Имя'), !S.title.en.trim() && tr('Page title', 'Заголовок страницы'), !/^\S+@\S+\.\S+$/.test(S.contact.email) && tr('Email', 'Почта'),
    ...bad(S.works, tr('Work', 'Работа')), ...bad(S.slides, tr('First screen', 'Первый экран')), ...bad(S.cards, tr('Service', 'Услуга')), ...S.links.map((l, i) => l.url && l.label.en ? '' : `${tr('Link', 'Ссылка')} ${i + 1}`)].filter(Boolean);
};
const base64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
$('#save').onclick = async () => {
  const m = missing(); failed = '';
  if (m.length) { failed = tr('The English text is missing in: ', 'Нет английского текста: ') + m.slice(0, 6).join(', '); return mark(); }
  S.strip = S.strip.filter(w => w.en.trim() || w.ru.trim());
  try {
    const was = used(JSON.parse(base)), now = used(S), add = [...now].filter(p => !was.has(p)), pictures = Object.fromEntries([...was].filter(p => !now.has(p)).map(p => [p, null]));
    let n = 0; const step = () => { busy = add.length ? tr(`Uploading pictures: ${n} of ${add.length}`, `Загрузка картинок: ${n} из ${add.length}`) : tr('Publishing…', 'Публикация…'); mark(); }; step();
    const queue = [...add]; await Promise.all([1, 2, 3].map(async () => { for (let p; p = queue.shift();) { pictures[p] = (await call('POST', '/picture', { content: await base64(files.get(p)), encoding: 'base64' })).sha; n++; step(); } }));
    busy = tr('Publishing…', 'Публикация…'); mark();
    const r = await call('POST', '/save', { rev, content: S, pictures });
    rev = r.rev; S.updated = r.updated; base = JSON.stringify(S); add.forEach(p => files.delete(p)); busy = false;
    done = tr('Published. The site updates in a minute or two.', 'Опубликовано. Сайт обновится через минуту-две.'); draw(); watch(r.updated);
  } catch (e) { busy = false; failed = say(e); if (S) mark(); }
};
const watch = async id => {                    // tells when the new version is really online
  for (let i = 0; i < 45; i++) {
    await new Promise(r => setTimeout(r, i ? 8000 : 1500));
    if (S?.updated !== id) return;
    try { if ((await (await fetch('../js/content.js?' + Date.now(), { cache: 'no-store' })).text()).includes(id)) { if (!dirty()) { done = tr('The new version is online.', 'Новая версия уже на сайте.'); mark(); } return; } } catch {}
  }
};
addEventListener('beforeunload', e => { if (S && dirty()) e.preventDefault(); });

if (token && API) start().catch(e => { if (form.hidden) login(say(e)); }); else login();
}
