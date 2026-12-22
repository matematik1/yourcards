// Перевіряє запущений локально Worker (cd worker && npm run dev).
// Кожен запуск бере випадкові IP, тож базу чистити не треба.
import test from 'node:test';
import assert from 'node:assert/strict';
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
  assert.match(id, /^[2-9a-z]{7}$/);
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
