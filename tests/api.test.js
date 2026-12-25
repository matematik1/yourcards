// Перевіряє запущений локально Worker (cd worker && npm run dev).
// Кожен запуск бере випадкові IP, тож базу чистити не треба.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUEST_DAILY_LIMIT as LIMIT } from '../src/config.js';

const API = process.env.API_URL ?? 'http://localhost:8787';
const ORIGIN = 'http://localhost:8080';

const card = (payload = {}) => ({
  templateId: 'thanks',
  payload: { to: 'Оля', title: 'Дякую', message: '<img src=x onerror=alert(1)>', ...payload },
  turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
});
// CF-Connecting-IP з клієнта працює лише локально; у проді його ставить Cloudflare.
const post = (body, ip, headers = {}) =>
  fetch(`${API}/api/cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': ip, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const run = Math.floor(Math.random() * 60000).toString(16);
const ip = (n) => `2001:db8:${run}:${n}::1`;

test('створення, читання і денний ліміт', async () => {
  const created = await post(card(), ip(1));
  assert.equal(created.status, 201);
  assert.equal(created.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const { id, expiresAt, remaining } = await created.json();
  assert.equal(remaining, LIMIT - 1);
  assert.match(id, /^[2-9a-hjkmnp-z]{12}$/);
  assert.ok(Math.abs(expiresAt - (Date.now() / 1000 + 30 * 86400)) < 60);

  const read = await fetch(`${API}/api/cards/${id}`, { headers: { Origin: ORIGIN } });
  assert.equal(read.status, 200);
  assert.equal((await read.json()).payload.message, '<img src=x onerror=alert(1)>');

  // Інші адреси тієї самої /64 рахуються як один гість
  for (let i = 1; i < LIMIT; i++) assert.equal((await post(card(), `2001:db8:${run}:1:ffff::${i}`)).status, 201);
  const over = await post(card(), `2001:db8:${run}:1:ffff::9`);
  assert.equal(over.status, 429);
  const body = await over.json();
  assert.equal(body.error, 'daily_limit');
  assert.ok(body.resetAt > Date.now() / 1000);

  // Скільки лишилося, сервер каже й без створення, і сама перевірка спроб не витрачає
  const left = async (n) => (await fetch(`${API}/api/limit`, { headers: { Origin: ORIGIN, 'CF-Connecting-IP': ip(n) } })).json();
  assert.deepEqual(await left(1), { remaining: 0, resetAt: body.resetAt });
  assert.equal((await left(9)).remaining, LIMIT);
  assert.equal((await left(9)).remaining, LIMIT);
});

test('одночасні запити не обходять ліміт', async () => {
  const statuses = (await Promise.all(Array.from({ length: LIMIT + 1 }, () => post(card(), ip(2))))).map((r) => r.status);
  assert.deepEqual(statuses.sort(), [...Array(LIMIT).fill(201), 429]);
});

test('чужий Origin, відсутній Origin і preflight', async () => {
  assert.equal((await post(card(), ip(3), { Origin: 'https://evil.example' })).status, 403);
  const noOrigin = await fetch(`${API}/api/cards`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(card()) });
  assert.equal(noOrigin.status, 403);
  const preflight = await fetch(`${API}/api/cards`, { method: 'OPTIONS', headers: { Origin: ORIGIN } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});

test('погані дані не витрачають денний ліміт', async () => {
  assert.equal((await post({ ...card(), templateId: 'evil' }, ip(4))).status, 400);
  assert.equal((await post('{oops', ip(4))).status, 400);
  assert.equal((await post({ ...card(), turnstileToken: '' }, ip(4))).status, 403);
  assert.equal((await post(card(), ip(4))).status, 201);
});

test('завеликий запит, не-JSON, невідомі id', async () => {
  assert.equal((await post(card({ message: 'я'.repeat(20000) }), ip(5))).status, 413);
  assert.equal((await post('x', ip(5), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await fetch(`${API}/api/cards/zzzzzzz`)).status, 404);
  assert.equal((await fetch(`${API}/api/cards/..%2f..`)).status, 404);
});

test('обмеження частоти: понад 5 спроб на хвилину', async () => {
  const statuses = [];
  for (let i = 0; i < 9; i++) statuses.push((await post('{', ip(6))).status);
  assert.ok(statuses.includes(429), statuses.join());
});

test('своя картинка: зберігається разом із листівкою, решта відхиляється', async () => {
  const files = JSON.parse(readFileSync(new URL('./images.json', import.meta.url), 'utf8'));
  const send = (n, payload, image) => {
    const form = new FormData();
    form.set('card', JSON.stringify(card(payload)));
    if (image) form.set('image', new Blob([image]), 'image');
    return fetch(`${API}/api/cards`, { method: 'POST', headers: { Origin: ORIGIN, 'CF-Connecting-IP': ip(n) }, body: form });
  };
  const jpeg = Buffer.from(files.jpeg, 'base64');
  const [ok, none, fake, big] = await Promise.all([
    send(20, { hero: 'photo' }, jpeg), send(21, { hero: 'photo' }), send(22, { hero: 'photo' }, '<svg onload=alert(1)>'),
    send(23, { hero: 'photo' }, Buffer.alloc(3.2 * 1024 * 1024)),
  ]);
  assert.deepEqual([ok.status, none.status, fake.status, big.status], [201, 400, 400, 413]);
  assert.deepEqual((await fake.json()).fields, [{ field: 'hero', code: 'bad_image' }]);

  const { id } = await ok.json();
  const image = await fetch(`${API}/api/cards/${id}/image`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(image.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.ok(!Buffer.from(await image.arrayBuffer()).includes('SECRET-GPS'));

  const [clip, wrong] = await Promise.all([send(25, { hero: 'photo' }, Buffer.from(files.mp4, 'base64')), send(26, { hero: 'photo' }, Buffer.from(files.hevc, 'base64'))]);
  assert.deepEqual([clip.status, wrong.status], [201, 400]);
  const video = await fetch(`${API}/api/cards/${(await clip.json()).id}/image`);
  assert.equal(video.headers.get('Content-Type'), 'video/mp4');
  assert.ok(!Buffer.from(await video.arrayBuffer()).includes('SECRET-GPS'));

  const plain = await (await post(card(), ip(24))).json();
  assert.equal((await fetch(`${API}/api/cards/${plain.id}/image`)).status, 404);
});

test('видалення: лише зі своїм ключем і разом із картинкою', async () => {
  const files = JSON.parse(readFileSync(new URL('./images.json', import.meta.url), 'utf8'));
  const form = new FormData();
  form.set('card', JSON.stringify(card({ hero: 'photo' })));
  form.set('image', new Blob([Buffer.from(files.jpeg, 'base64')]), 'image');
  const made = await fetch(`${API}/api/cards`, { method: 'POST', headers: { Origin: ORIGIN, 'CF-Connecting-IP': ip(30) }, body: form });
  const { id, key } = await made.json();
  const other = await (await post(card(), ip(31))).json();
  assert.match(key, /^[0-9a-f]{32}$/);
  assert.ok(!JSON.stringify(await (await fetch(`${API}/api/cards/${id}`)).json()).includes(key), 'отримувач ключа не бачить');

  const remove = (target, secret, origin = ORIGIN) =>
    fetch(`${API}/api/cards/${target}`, { method: 'DELETE', headers: { ...(origin && { Origin: origin }), ...(secret && { 'X-Card-Key': secret }) } });
  assert.equal((await remove(id)).status, 404);
  assert.equal((await remove(id, '0'.repeat(32))).status, 404);
  assert.equal((await remove(id, other.key)).status, 404);
  assert.equal((await remove(id, key, null)).status, 403);
  assert.equal((await remove(id, key, 'https://evil.example')).status, 403);
  assert.equal((await fetch(`${API}/api/cards/${id}`)).status, 200);

  const pre = await fetch(`${API}/api/cards/${id}`, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'DELETE' } });
  assert.match(pre.headers.get('Access-Control-Allow-Methods'), /DELETE/);
  assert.match(pre.headers.get('Access-Control-Allow-Headers'), /X-Card-Key/i);
  const gone = await remove(id, key);
  assert.equal(gone.status, 200);
  assert.equal(gone.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.deepEqual([(await fetch(`${API}/api/cards/${id}`)).status, (await fetch(`${API}/api/cards/${id}/image`)).status], [404, 404]);
  assert.equal((await remove(id, key)).status, 404);
  assert.equal((await fetch(`${API}/api/cards/${other.id}`)).status, 200);
});

test('лічильник відкриттів: лише за ключем, без повторів і без відкриттів автора', async () => {
  const [one, two] = await Promise.all([post(card(), ip(40)), post(card(), ip(41))].map(async (r) => (await r).json()));
  const open = async (id, from, own = '') => (await fetch(`${API}/api/cards/${id}${own}`, { headers: { 'CF-Connecting-IP': ip(from) } })).arrayBuffer();
  const ask = (body, headers = { Origin: ORIGIN }) => fetch(`${API}/api/views`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  await open(one.id, 42);
  await open(one.id, 42); // той самий відвідувач за ту саму хвилину
  await open(one.id, 43);
  await open(one.id, 44, '?own');
  await new Promise((r) => setTimeout(r, 400)); // лічильник пишеться після відповіді

  const good = await ask([{ id: one.id, key: one.key }, { id: two.id, key: one.key }, { id: 'zzz', key: 5 }, null]);
  assert.equal(good.status, 200);
  assert.deepEqual(await good.json(), { views: { [one.id]: 2 }, expires: { [one.id]: one.expiresAt } });
  assert.deepEqual(await (await ask([{ id: two.id, key: two.key }])).json(), { views: { [two.id]: 0 }, expires: { [two.id]: two.expiresAt } });
  assert.equal((await ask([], {})).status, 403);
  assert.equal((await ask({})).status, 400);
  assert.equal((await ask(Array(101).fill({}))).status, 400);
  assert.equal((await fetch(`${API}/api/views`)).status, 405);
});

test('мова за країною: лише читання, чужий сайт не пройде', async () => {
  const ok = await fetch(`${API}/api/locale`, { headers: { Origin: ORIGIN } });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const place = await ok.json();
  assert.ok([null, 'uk', 'ru', 'en'].includes(place.lang));
  assert.equal(typeof place.ru, 'boolean');
  assert.equal((await fetch(`${API}/api/locale`, { method: 'POST', headers: { Origin: ORIGIN } })).status, 405);
  assert.equal((await fetch(`${API}/api/locale`, { headers: { Origin: 'https://evil.example' } })).status, 403);
});

test('скарга: лише відома причина й наявна листівка, без зайвих даних', async () => {
  const { id } = await (await post(card(), ip(40))).json();
  const report = (target, reason, n, origin = ORIGIN) => fetch(`${API}/api/cards/${target}/report`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin && { Origin: origin }), 'CF-Connecting-IP': ip(n) }, body: JSON.stringify({ reason }),
  });
  assert.equal((await report(id, 'photo', 41)).status, 201);
  assert.equal((await report(id, 'photo', 42)).status, 201);
  assert.equal((await report(id, "x'); DROP TABLE cards;--", 41)).status, 400);
  assert.equal((await report('zzzzzzzzzzzz', 'photo', 41)).status, 404);
  assert.equal((await report(id, 'photo', 43, null)).status, 403);
  assert.equal((await report(id, 'photo', 43, 'https://evil.example')).status, 403);
  assert.equal((await fetch(`${API}/api/cards/${id}/report`)).status, 405);
  const pre = await fetch(`${API}/api/cards/${id}/report`, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST' } });
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const statuses = [];
  for (let i = 0; i < 8; i++) statuses.push((await report(id, 'other', 44)).status);
  assert.ok(statuses.includes(429), statuses.join());
});
