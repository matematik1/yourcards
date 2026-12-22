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
  assert.deepEqual([value.payload.hero, value.payload.motion, value.payload.game, value.payload.effect], ['none', 'drift', 'none', 'hearts']);
});

test('персонаж, рух і гра лише зі списку', () => {
  const card = (extra) => ({ templateId: 'sorry', payload: { to: 'Оля', title: 'Вибач', message: 'Мир?', ...extra } });
  assert.equal(validateCard(card({ hero: 'fox', motion: 'swirl', game: 'catch', effect: 'gems' })).ok, true);
  for (const bad of [{ hero: '../../evil' }, { motion: 'x' }, { game: 1 }]) assert.equal(validateCard(card(bad)).ok, false);
});

test('у кожного варіанта є переклад і файл картинки', async () => {
  const { existsSync } = await import('node:fs');
  const { UI, CARD } = await import('../src/i18n.js');
  const { TEMPLATES, HEROES, CUSTOM_HEROES } = await import('../assets/templates.js');
  for (const [lang, ui] of Object.entries(UI)) {
    assert.deepEqual(Object.keys(ui).sort(), Object.keys(UI.uk).sort(), lang);
    assert.deepEqual(Object.keys(CARD[lang]).sort(), Object.keys(CARD.uk).sort(), lang);
    for (const [id, { fields }] of Object.entries(TEMPLATES)) {
      assert.equal(CARD[lang].phrases[id].length, 3);
      assert.ok(CARD[lang].phrases.cover.every((x) => x.length <= 100));
      assert.ok(ui[`t_${id}`] && CARD[lang].defaults[id], `${lang} ${id}`);
      for (const f of fields.filter((x) => ['theme', 'hero', 'effect', 'motion', 'game'].includes(x.name))) {
        for (const v of f.values) assert.ok(ui[`${f.name}_${v}`], `${lang} ${f.name}_${v}`);
      }
    }
  }
  for (const h of HEROES.slice(1).filter((x) => !CUSTOM_HEROES.includes(x))) assert.ok(existsSync(new URL(`../assets/characters/${h}.webp`, import.meta.url)), h);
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
  assert.equal(card(['mimosa']).value.payload.bouquet[0], 'goldenrod');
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
