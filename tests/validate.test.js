import { langByCountry } from '../src/locale.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCard, cleanText } from '../src/validate.js';
import { GREENS, REPLACED_HEROES, TEMPLATES, VASES } from '../assets/templates.js';

const love = (over = {}) => ({
  templateId: 'love',
  payload: { to: 'Оля', title: 'Підеш зі мною?', yes: 'Так', no: 'Ні', message: 'О 19:00', ...over },
});
const codes = (result) => result.errors.map((e) => `${e.field}:${e.code}`);

test('коректна листівка проходить і отримує значення за замовчуванням', () => {
  const r = validateCard(love());
  assert.equal(r.ok, true);
  assert.equal(r.value.payload.lang, 'uk');
  assert.equal(r.value.payload.theme, 'rose');
  assert.equal(r.value.payload.from, '');
});

test('templateId лише з whitelist, включно з іменами з прототипу', () => {
  for (const templateId of ['nope', '__proto__', 'constructor', 'toString', null, 5, ['love']]) {
    assert.deepEqual(codes(validateCard({ templateId, payload: {} })), ['templateId:not_allowed']);
  }
});

test('невідомі поля відхиляються', () => {
  assert.deepEqual(codes(validateCard(love({ html: '<b>' }))), ['html:unknown']);
});

test('довжина рахується в символах, а не в UTF-16', () => {
  assert.equal(validateCard(love({ to: '💜'.repeat(40) })).ok, true);
  assert.deepEqual(codes(validateCard(love({ to: 'я'.repeat(41) }))), ['to:too_long']);
});

test('порожні обовʼязкові поля, чужі теми та неправильні типи', () => {
  assert.deepEqual(codes(validateCard(love({ to: ' \n ' }))), ['to:required']);
  assert.deepEqual(codes(validateCard(love({ theme: 'night' }))), ['theme:not_allowed']);
  assert.deepEqual(codes(validateCard(love({ message: { a: 1 } }))), ['message:type']);
});

test('число місяців і список моментів мають межі', () => {
  const months = (over) => validateCard({ templateId: 'months', payload: { to: 'Оля', message: 'Люблю', ...over } });
  assert.equal(months({}).value.payload.count, 7);
  assert.deepEqual(codes(months({ count: 0 })), ['count:range']);
  assert.deepEqual(codes(months({ count: '7' })), ['count:type']);
  assert.deepEqual(codes(months({ moments: Array(13).fill('a') })), ['moments:too_many']);
  assert.deepEqual(codes(months({ moments: ['a'.repeat(81)] })), ['moments:too_long']);
});

test('невидимі та керівні символи прибираються, ZWJ-емодзі лишаються', () => {
  assert.equal(cleanText('a\u202Eb\u0000c\u200B'), 'abc');
  assert.equal(cleanText('👩‍❤️‍👨'), '👩‍❤️‍👨');
  assert.equal(cleanText('a\n\n\n\nb', true), 'a\n\nb');
});

test('кожен шаблон має мову, тему й ефект', () => {
  for (const { fields } of Object.values(TEMPLATES)) {
    const names = fields.map((f) => f.name);
    for (const name of ['to', 'from', 'message', 'lang', 'theme', 'effect']) assert.ok(names.includes(name));
  }
});

test('листівка без нових полів (зі старої бази) отримує типові значення', () => {
  const { ok, value } = validateCard({ templateId: 'months', payload: { to: 'Оля', count: 7, message: 'Привіт' } });
  assert.equal(ok, true);
  assert.deepEqual([value.payload.hero, value.payload.motion, value.payload.typing, value.payload.typingSpeed, value.payload.games, value.payload.riddles, value.payload.effect], ['none', 'drift', 'letters', 'normal', [], [], 'hearts']);
});

test('персонаж, рух і гра лише зі списку', () => {
  const card = (extra) => ({ templateId: 'sorry', payload: { to: 'Оля', title: 'Вибач', message: 'Мир?', ...extra } });
  assert.equal(validateCard(card({ hero: 'fox', motion: 'swirl', games: ['catch', 'word'], effect: 'gems' })).ok, true);
  for (const bad of [{ hero: '../../evil' }, { motion: 'x' }, { typing: 'x' }, { typingSpeed: 5 }, { game: 1 }, { games: 'catch' }, { games: ['chess'] }, { games: ['catch', 'catch'] }, { word: 'дві частини' }, { word: 'я' }]) assert.equal(validateCard(card(bad)).ok, false);
});

test('у кожного варіанта є переклад і файл картинки', async () => {
  const { existsSync } = await import('node:fs');
  const { UI, CARD } = await import('../src/i18n.js');
  const { TEMPLATES, HEROES, CUSTOM_HEROES, LIVE_HEROES } = await import('../assets/templates.js');
  for (const [lang, ui] of Object.entries(UI)) {
    assert.deepEqual(Object.keys(ui).sort(), Object.keys(UI.uk).sort(), lang);
    assert.deepEqual(Object.keys(CARD[lang]).sort(), Object.keys(CARD.uk).sort(), lang);
    for (const [id, { fields }] of Object.entries(TEMPLATES)) {
      assert.equal(CARD[lang].phrases[id].length, 3);
      assert.ok(CARD[lang].phrases.cover.every((x) => x.length <= 100));
      assert.ok(ui[`t_${id}`] && CARD[lang].defaults[id], `${lang} ${id}`);
      for (const f of fields.filter((x) => ['theme', 'hero', 'effect', 'motion', 'typing', 'typingSpeed', 'games'].includes(x.name))) {
        for (const v of f.values) assert.ok(ui[`${f.name === 'games' ? 'game' : f.name}_${v}`], `${lang} ${f.name}_${v}`);
      }
    }
  }
  for (const h of HEROES.slice(1).filter((x) => !CUSTOM_HEROES.includes(x))) assert.ok(existsSync(new URL(`../assets/characters/${h}.webp`, import.meta.url)), h);
  for (const h of LIVE_HEROES) assert.ok(HEROES.includes(h) && existsSync(new URL(`../assets/characters/${h}.mp4`, import.meta.url)), h);
});

test('місце персонажа: типово замість звіра, і лише там, де звір є', () => {
  const place = (templateId, heroPlace) => {
    const need = { months: {}, love: { title: 'Т', yes: 'Так', no: 'Ні' }, sorry: { title: 'Т' }, newyear: { title: 'Т' } }[templateId];
    return validateCard({ templateId, payload: { to: 'А', message: 'Б', ...need, ...(heroPlace && { heroPlace }) } });
  };
  for (const id of ['months', 'love', 'sorry']) {
    assert.equal(place(id).value.payload.heroPlace, 'scene');
    assert.equal(place(id, 'beside').value.payload.heroPlace, 'beside');
    assert.equal(place(id, 'zzz').ok, false);
  }
  assert.equal(place('newyear').value.payload.heroPlace, undefined);
});

test('букет: лише знайомі квіти й непарна кількість', async () => {
  const { BOUQUETS, FLOWERS, MAX_FLOWERS } = await import('../assets/templates.js');
  const { UI } = await import('../src/i18n.js');
  const { VESSELS, bouquetSpots, flowersArt } = await import('../assets/art.js');
  const card = (bouquet) => validateCard({ templateId: 'flowers', payload: { to: 'Мама', title: 'Тобі', message: 'Вітаю', bouquet } });
  assert.deepEqual(card(undefined).value.payload.bouquet, BOUQUETS.spring); // листівки, створені до появи букетів
  for (const [id, list] of Object.entries(BOUQUETS)) assert.ok(card(list).ok && UI.uk[`bouquet_${id}`], id);
  for (const id of FLOWERS) assert.ok(card([id]).ok && UI.uk[`flower_${id}`], id);
  const roses = (n) => Array(n).fill('rose');
  for (const n of [2, 4, 10]) assert.deepEqual(codes(card(roses(n))), ['bouquet:even']);
  assert.deepEqual(codes(card([])), ['bouquet:required']);
  assert.deepEqual(codes(card(roses(MAX_FLOWERS + 2))), ['bouquet:too_many']);
  assert.deepEqual(codes(card(['<svg>'])), ['bouquet:not_allowed']);
  assert.deepEqual(codes(card('rose')), ['bouquet:type']);
  for (let n = 1; n <= MAX_FLOWERS; n++) {
    assert.equal(bouquetSpots(roses(n)).length, n);
    for (const vase of VASES) {
      assert.ok(!/NaN|undefined/.test(flowersArt({ bouquet: roses(n), vase })), `${vase} ${n}`);
      const { rim, half } = VESSELS[vase]();
      for (const { vase: [x, y, angle] } of bouquetSpots(roses(n), vase)) { // стебло перетинає край вази лише в межах горла
        const atRim = x + (y - rim) * Math.tan((angle * Math.PI) / 180);
        assert.ok(y > rim && Math.abs(x - 180) < half && Math.abs(atRim - 180) < half, `${vase} ${n}: ${x} ${atRim}`);
      }
    }
  }
  for (const old of ['mimosa', 'goldenrod']) assert.equal(card([old]).value.payload.bouquet[0], 'daylily');
  const glass = validateCard({ templateId: 'flowers', payload: { to: 'Мама', title: 'Тобі', message: 'Вітаю', vase: 'glass' } });
  assert.equal(glass.value.payload.vase, 'box');
  for (const id of [...VASES.map((v) => `vase_${v}`), ...GREENS.map((g) => `greens_${g}`)]) for (const lang of ['uk', 'ru', 'en']) assert.ok(UI[lang][id], id);
});

test('зони дотику мають висоту: пропорції в CSS узяті в calc()', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../assets/card.css', import.meta.url), 'utf8');
  // Без calc() вираз «ширина / 360 / 330» дає нуль, і кнопка зникає з-під пальця
  for (const rule of css.match(/\.(bloom|pet)-btn \{ --ratio[^;]+;/g)) assert.match(rule, /calc\(/);
  assert.equal(css.match(/\.(bloom|pet)-btn \{ --ratio/g).length, 2);
});

test('старі листівки з прибраними персонажами відкриваються з новими', async () => {
  const card = (hero) => validateCard({ templateId: 'sorry', payload: { to: 'Оля', title: 'Вибач', message: 'Мир?', hero } });
  for (const [old, next] of Object.entries(REPLACED_HEROES)) assert.equal(card(old).value.payload.hero, next);
  for (const bad of ['toString', '__proto__', 'constructor']) assert.equal(card(bad).ok, false);
});

test('ліміт у підписі збігається з лімітом сервера', async () => {
  const { readFileSync } = await import('node:fs');
  const { GUEST_DAILY_LIMIT } = await import('../src/config.js');
  const jsonc = readFileSync(new URL('../worker/wrangler.jsonc', import.meta.url), 'utf8');
  assert.equal(Number(/"GUEST_DAILY_LIMIT": "(\d+)"/.exec(jsonc)[1]), GUEST_DAILY_LIMIT);
});

test('картинки: метадані зникають, підробки не проходять', async () => {
  const { readFileSync } = await import('node:fs');
  const { cleanImage, MAX_IMAGE_BYTES } = await import('../src/image.js');
  const files = JSON.parse(readFileSync(new URL('./images.json', import.meta.url), 'utf8'));
  const bytes = (name) => new Uint8Array(Buffer.from(files[name], 'base64'));
  for (const type of ['png', 'jpeg', 'webp']) {
    const source = bytes(type);
    assert.ok(Buffer.from(source).includes('SECRET-GPS'), `${type}: у фікстурі є EXIF`);
    const clean = cleanImage(source);
    assert.equal(clean.type, `image/${type}`);
    assert.ok(!Buffer.from(clean.bytes).includes('SECRET-GPS'), type);
    assert.deepEqual(cleanImage(clean.bytes).bytes, clean.bytes, `${type}: повторне очищення нічого не міняє`);
    const tail = cleanImage(new Uint8Array([...source, ...Buffer.from('<script>alert(1)</script>')]));
    assert.ok(!Buffer.from(tail.bytes).includes('<script>'), `${type}: хвіст відрізано`);
    assert.equal(cleanImage(source.slice(0, source.length >> 1)), null, `${type}: обрізаний файл`);
  }
  assert.equal(cleanImage(bytes('wide')), null);
  assert.equal(cleanImage(new Uint8Array(Buffer.from('<svg onload=alert(1)>'))), null);
  assert.equal(cleanImage(new Uint8Array(0)), null);
  assert.equal(cleanImage(new Uint8Array(MAX_IMAGE_BYTES + 1)), null);
});

test('анімації: GPS, коментарі й звук зникають, чужі формати не проходять', async () => {
  const { readFileSync } = await import('node:fs');
  const { cleanImage, MAX_MOVING_BYTES } = await import('../src/image.js');
  const files = JSON.parse(readFileSync(new URL('./images.json', import.meta.url), 'utf8'));
  const bytes = (name) => new Uint8Array(Buffer.from(files[name], 'base64'));
  for (const [name, type] of [['gif', 'image/gif'], ['webpmoving', 'image/webp'], ['mp4', 'video/mp4']]) {
    const source = bytes(name);
    assert.ok(Buffer.from(source).includes('SECRET-GPS'), `${name}: у фікстурі є зайве`);
    const clean = cleanImage(source);
    assert.deepEqual([clean.type, clean.moving], [type, true]);
    assert.ok(!Buffer.from(clean.bytes).includes('SECRET-GPS') && !Buffer.from(clean.bytes).includes('+50.45'), name);
    assert.deepEqual(cleanImage(clean.bytes).bytes, clean.bytes, `${name}: повторне очищення нічого не міняє`);
    assert.equal(cleanImage(source.slice(0, source.length >> 1)), null, `${name}: обрізаний файл`);
    const tail = cleanImage(new Uint8Array([...source, ...Buffer.from('<script>alert(1)</script>')]));
    assert.ok(!tail || !Buffer.from(tail.bytes).includes('<script>'), `${name}: хвіст`);
    // Зіпсований файл не має ні повісити сервер, ні впасти з помилкою
    for (let i = 0; i < 400; i++) {
      const broken = source.slice();
      for (let k = 0; k < 6; k++) broken[Math.floor(Math.random() * broken.length)] = Math.floor(Math.random() * 256);
      cleanImage(broken);
    }
  }
  const clean = Buffer.from(cleanImage(bytes('mp4')).bytes);
  assert.ok(!clean.includes('mp4a') && !clean.includes('soun'), 'звукової доріжки немає');
  for (const name of ['hevc', 'mov']) assert.equal(cleanImage(bytes(name)), null, name);
  assert.equal(cleanImage(new Uint8Array(MAX_MOVING_BYTES + 1)), null);
  assert.equal(cleanImage(bytes('mp4'), { anySize: true }).moving, true);
});

test('ігри: порядок сталий, стара листівка з однією грою працює', () => {
  assert.deepEqual(validateCard(love({ games: ['catch', 'riddles'], riddles: [riddle()] })).value.payload.games, ['riddles', 'catch']);
  assert.deepEqual(validateCard(love({ game: 'memory' })).value.payload.games, ['memory']);
  assert.deepEqual(validateCard(love({ game: 'none' })).value.payload.games, []);
  assert.deepEqual(codes(validateCard(love({ game: 'chess' }))), ['game:unknown']);
  assert.equal(validateCard(love({ word: 'Їжачок' })).value.payload.word, 'Їжачок');
});

const riddle = (over = {}) => ({ q: 'Висить груша, не можна скушать', answers: ['Лампа', 'Кавун'], right: 0, hint: '', ...over });

test('загадки: від 1 до 5, у кожній 2–4 різні відповіді, підказка необовʼязкова', () => {
  const card = (riddles) => validateCard(love({ games: ['riddles'], riddles }));
  assert.deepEqual(card([riddle(), riddle({ hint: 'Світить' })]).value.payload.riddles[1].hint, 'Світить');
  const { hint, ...bare } = riddle();
  assert.equal(card([bare]).value.payload.riddles[0].hint, '');
  assert.deepEqual(codes(card([])), ['riddles:riddle']);
  assert.equal(card(Array(5).fill(riddle())).ok, true);
  assert.deepEqual(codes(card(Array(6).fill(riddle()))), ['riddles:too_many']);
  const broken = card([riddle(), riddle({ q: ' ' })]).errors[0];
  assert.deepEqual([broken.code, broken.at], ['riddle', 1]);
  assert.deepEqual(codes(card([riddle({ answers: ['Так', 'так'] })])), ['riddles:same_answers']);
  assert.deepEqual(codes(card([riddle({ q: 'я'.repeat(201) })])), ['riddles:too_long']);
  for (const bad of [{ answers: ['Одна'] }, { answers: ['1', '2', '3', '4', '5'] }, { right: 2 }, { right: '0' }, { html: '<b>' }]) assert.deepEqual(codes(card([riddle(bad)])), ['riddles:type']);
  // Без вибраної гри загадки не зберігаються
  assert.deepEqual(validateCard(love({ riddles: [riddle()] })).value.payload.riddles, []);
});

test('свічок стільки, скільки років, і всі стоять на торті', async () => {
  const { candlesFor, candleSpots, flameSpots } = await import('../assets/art.js');
  assert.equal(candlesFor(0), 5);
  for (let age = 1; age <= 120; age++) {
    const { spots } = candleSpots(age);
    assert.equal(spots.length, age);
    assert.equal(flameSpots(age).length, age);
    for (const [x, y] of spots) assert.ok(((x - 180) / 82) ** 2 + ((y - 88) / 34) ** 2 <= 1, `${age}: ${x} ${y}`);
    assert.equal(new Set(spots.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)).size, age, `${age}: свічки не стоять одна в одній`);
  }
});

test('у кожної теми є тло, у кожної квітки стебло, у кожної вази малюнок', async () => {
  const { existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const { backdropUrl } = await import('../assets/art.js');
  const { FLOWERS } = await import('../assets/templates.js');
  for (const [id, { fields }] of Object.entries(TEMPLATES)) {
    for (const theme of fields.find((f) => f.name === 'theme').values) assert.ok(existsSync(fileURLToPath(backdropUrl(id, theme))), `${id} ${theme}`);
  }
  const files = [...FLOWERS.flatMap((id) => [`flowers/${id}`, `scenes/stem-${id}`]), ...VASES.flatMap((id) => [`scenes/${id}-front`, `scenes/${id}-back`])];
  for (const file of files) assert.ok(existsSync(new URL(`../assets/${file}.webp`, import.meta.url)), file);
});

test('сторінки посилань свіжі: npm run pages', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { pages } = await import('../tools/pages.js');
  const list = pages();
  assert.equal(list.length, 36);
  for (const { path, html } of list) {
    assert.equal(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), html, path);
    const image = /og:image" content="https:\/\/matematik1\.github\.io\/yourcards\/([^"]+)/.exec(html)[1];
    assert.ok(existsSync(new URL(`../${image}`, import.meta.url)), image);
  }
});

test('сторінки для пошуку: свіжі, з описом, без битих посилань і чужих мов', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { everything, landingPages, homePages, sitemap } = await import('../tools/pages.js');
  const { SITE } = await import('../src/config.js');
  const at = (path) => new URL(`../${path}`, import.meta.url);
  for (const { path, html } of everything()) assert.equal(readFileSync(at(path), 'utf8'), html, path);
  const found = [...landingPages(), ...homePages()];
  const titles = new Set();
  for (const { path, html } of found) {
    const title = /<title>([^<]+)/.exec(html)[1];
    const text = /name="description" content="([^"]+)/.exec(html)[1];
    assert.ok(title.length <= 65, `${path}: ${title.length}`);
    assert.ok(text.length >= 70 && text.length <= 165, `${path}: ${text.length}`);
    assert.ok(!titles.has(title), title);
    titles.add(title);
    assert.ok(!/noindex|undefined/.test(html), path);
    assert.equal(html.match(/<h1/g).length, 1, path);
    const others = html.match(/<link rel="alternate" hreflang="(uk|ru|en)" href/g) ?? [];
    assert.equal(others.length, path.startsWith('ru/') ? 0 : 2, path);
    assert.ok(path.startsWith('ru/') || !/<link[^>]+yourcards\/ru\//.test(html), path);
    for (const [, link] of html.matchAll(/(?:href|src)="(?!https?:|mailto:|data:)([^"#?]+)/g)) {
      const file = new URL(link, new URL(path, 'http://x/')).pathname.slice(1);
      assert.ok(existsSync(at(file)) || existsSync(at(`${file}.html`)), `${path}: ${link}`);
    }
  }
  for (const [, address] of sitemap().html.matchAll(/<loc>([^<]+)/g)) {
    const file = address.slice(SITE.length + 1);
    assert.ok(existsSync(at(file.endsWith('/') || !file ? `${file}index.html` : `${file}.html`)), address);
  }
  assert.ok(!/\/ru\//.test(sitemap().html), 'російські сторінки не для пошуку');
  // Логотип у шапці має бути на кожній сторінці з карти сайту
  for (const [, address] of sitemap().html.matchAll(/<loc>([^<]+)/g)) {
    const file = address.slice(SITE.length + 1);
    const html = readFileSync(at(file.endsWith('/') || !file ? `${file}index.html` : `${file}.html`), 'utf8');
    assert.match(html, /class="logo"[^>]*><img src="[^"]*favicon\.svg"/, address);
  }
  const index = readFileSync(at('index.html'), 'utf8');
  assert.ok(index.includes(`<link rel="canonical" href="${SITE}/">`));
});

test('мова сайту за країною: Україна, країни СНД, решта світу', () => {
  assert.equal(langByCountry('UA'), 'uk');
  for (const country of ['RU', 'BY', 'KZ', 'KG', 'TJ', 'TM', 'UZ', 'AM', 'AZ', 'MD']) assert.equal(langByCountry(country), 'ru', country);
  for (const country of ['PL', 'DE', 'US', 'GB', 'GE', 'LT']) assert.equal(langByCountry(country), 'en', country);
  for (const country of [undefined, null, '', 'XX', 'T1', 'ua']) assert.equal(langByCountry(country), null, String(country));
});

test('поява тексту: частини дають той самий текст, довгий лист не затягується', async () => {
  const { splitText, stepFor } = await import('../src/typing.js');
  const { TYPINGS, TYPING_SPEEDS } = await import('../assets/templates.js');
  for (const text of ['Привіт, 👨‍👩‍👧!\n\n  Як  ти?', 'й', ' ', '🇺🇦 їжак ']) {
    for (const typing of TYPINGS) assert.equal(splitText(text, typing).join(''), text, `${typing}: «${text}»`);
  }
  assert.equal(splitText('👨‍👩‍👧', 'letters').length, 1);
  for (const typing of TYPINGS.filter((x) => x !== 'none')) {
    for (const speed of TYPING_SPEEDS) for (const n of [1, 40, 500]) assert.ok(stepFor(n, typing, speed) * n <= 15300, `${typing} ${speed} ${n}`);
  }
});

test('малюнки без вбудованих стилів: CSP їх блокує', async () => {
  const { ART } = await import('../assets/art.js');
  assert.deepEqual(Object.keys(ART).sort(), Object.keys(TEMPLATES).sort());
  for (const [templateId, draw] of Object.entries(ART)) {
    const { payload } = validateCard({ templateId, payload: { to: 'Оля', title: 'Привіт', message: 'Привіт', yes: 'Так', no: 'Ні', count: 3 } }).value ?? { payload: { theme: 'night' } };
    assert.ok(!/\sstyle=/.test(draw(payload)), templateId);
  }
});
