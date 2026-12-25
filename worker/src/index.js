import { langByCountry } from '../../src/locale.js';
import { CUSTOM_HEROES } from '../../assets/templates.js';
import { MAX_MOVING_BYTES, cleanImage } from '../../src/image.js';
import { REPORT_REASONS, validateCard } from '../../src/validate.js';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_FORM_BYTES = MAX_MOVING_BYTES + MAX_BODY_BYTES;
// У безкоштовному сховищі 1 ГБ. Спершу перестаємо брати анімації, а останнє місце лишаємо звичайним фото
const ROOM = { moving: 700 * 1024 * 1024, still: 950 * 1024 * 1024 };
const ID_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'; // без 0/o, 1/i/l
const ID_LENGTH = 12;
const ID_PATTERN = new RegExp(`^(?:[${ID_ALPHABET}]{${ID_LENGTH}}|[${ID_ALPHABET}]{7})$`); // 7: листівки, створені раніше
const KEY_PATTERN = /^[0-9a-f]{32}$/;
const MAX_VIEWS = 100; // листівок в одному запиті про відкриття
const DAY = 86400;

const nowSeconds = () => Math.floor(Date.now() / 1000);
const csv = (value) => (value ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const positiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return n > 0 ? n : fallback;
};

class ApiError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.body = { error: code, ...extra };
  }
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    const originAllowed = origin !== null && csv(env.ALLOWED_ORIGINS).includes(origin);
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000',
      Vary: 'Origin',
      ...(originAllowed && { 'Access-Control-Allow-Origin': origin }),
    };

    try {
      const { protocol, hostname } = new URL(request.url);
      if (protocol === 'http:' && !['localhost', '127.0.0.1'].includes(hostname)) throw new ApiError(403, 'https_required');
      // Браузер завжди шле Origin на крос-доменні запити; чужий сайт далі не пройде.
      if (origin !== null && !originAllowed) throw new ApiError(403, 'origin_not_allowed');
      const { status, body, file } = await route(request, env, ctx, originAllowed, headers);
      if (file) return imageResponse(file, headers);
      return new Response(body === null ? null : JSON.stringify(body), { status, headers });
    } catch (err) {
      if (err instanceof ApiError) {
        return new Response(JSON.stringify(err.body), { status: err.status, headers });
      }
      console.error('unhandled', err?.stack ?? String(err));
      return new Response(JSON.stringify({ error: 'server_error' }), { status: 500, headers });
    }
  },

  // Прибирання раз на добу. Прострочену листівку GET не віддає й до цього моменту.
  async scheduled(_event, env) {
    const cutoffDay = new Date(Date.now() - 2 * DAY * 1000).toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM cards WHERE expires_at IS NOT NULL AND expires_at <= ?').bind(nowSeconds()),
      env.DB.prepare('DELETE FROM daily_quota WHERE day < ?').bind(cutoffDay),
      env.DB.prepare('DELETE FROM reports WHERE card_id NOT IN (SELECT id FROM cards)'),
    ]);
  },
};

async function route(request, env, ctx, originAllowed, headers) {
  const { pathname } = new URL(request.url);

  if (pathname === '/api/cards') {
    if (request.method === 'OPTIONS') {
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
      headers['Access-Control-Max-Age'] = '86400';
      return { status: 204, body: null };
    }
    if (request.method === 'POST') {
      if (!originAllowed) throw new ApiError(403, 'origin_not_allowed');
      return createCard(request, env);
    }
    throw new ApiError(405, 'method_not_allowed');
  }

  // Скільки разів відкрили листівки: каже лише тому, хто має їхні ключі
  if (pathname === '/api/views') {
    if (request.method === 'OPTIONS') {
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
      headers['Access-Control-Max-Age'] = '86400';
      return { status: 204, body: null };
    }
    if (request.method !== 'POST') throw new ApiError(405, 'method_not_allowed');
    if (!originAllowed) throw new ApiError(403, 'origin_not_allowed');
    return readViews(request, env);
  }

  // Мова сайту за країною. Адресу й країну не записуємо.
  if (pathname === '/api/locale') {
    if (request.method !== 'GET') throw new ApiError(405, 'method_not_allowed');
    const lang = langByCountry(request.cf?.country);
    return { status: 200, body: { lang, ru: lang === 'ru' || await isRuOpen(request, env) } };
  }

  // Чи лишилися сьогодні спроби: адмін міг скинути ліміт, а браузер про це не знає
  if (pathname === '/api/limit') {
    if (request.method !== 'GET') throw new ApiError(405, 'method_not_allowed');
    return readLimit(request, env);
  }

  const reported = pathname.match(/^\/api\/cards\/([^/]+)\/report$/);
  if (reported) {
    if (request.method === 'OPTIONS') {
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
      headers['Access-Control-Max-Age'] = '86400';
      return { status: 204, body: null };
    }
    if (request.method !== 'POST') throw new ApiError(405, 'method_not_allowed');
    if (!originAllowed) throw new ApiError(403, 'origin_not_allowed');
    return reportCard(reported[1], request, env);
  }

  const match = pathname.match(/^\/api\/cards\/([^/]+?)(\/image)?$/);
  if (match) {
    if (!match[2] && request.method === 'OPTIONS') {
      headers['Access-Control-Allow-Methods'] = 'GET, DELETE, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'X-Card-Key';
      headers['Access-Control-Max-Age'] = '86400';
      return { status: 204, body: null };
    }
    if (!match[2] && request.method === 'DELETE') {
      if (!originAllowed) throw new ApiError(403, 'origin_not_allowed');
      return deleteCard(match[1], request, env);
    }
    if (request.method !== 'GET') throw new ApiError(405, 'method_not_allowed');
    return match[2] ? readImage(match[1], request, env) : readCard(match[1], request, env, ctx);
  }

  throw new ApiError(404, 'not_found');
}

async function createCard(request, env) {
  if (!env.TURNSTILE_SECRET) {
    console.error('TURNSTILE_SECRET is not set');
    throw new ApiError(503, 'not_configured');
  }

  const ip = clientIp(request);
  const { success } = await env.CREATE_LIMITER.limit({ key: ip });
  if (!success) throw new ApiError(429, 'rate_limited');

  const { input, upload } = await readInput(request);
  const checked = validateCard({ templateId: input?.templateId, payload: input?.payload });
  if (!checked.ok) throw new ApiError(400, 'validation', { fields: checked.errors });

  let image = null;
  if (CUSTOM_HEROES.includes(checked.value.payload.hero)) {
    image = upload && cleanImage(upload);
    if (!image) throw new ApiError(400, 'validation', { fields: [{ field: 'hero', code: upload ? 'bad_image' : 'required' }] });
  }

  await verifyTurnstile(input.turnstileToken, request, env);
  if (image) await checkRoom(image, env);

  const quota = await takeDailyQuota(ip, env);
  try {
    const { templateId, payload } = checked.value;
    const createdAt = nowSeconds();
    const expiresAt = createdAt + positiveInt(env.GUEST_TTL_DAYS, 30) * DAY;
    const key = hex(crypto.getRandomValues(new Uint8Array(16)));
    const id = await insertCard(env, templateId, JSON.stringify(payload), createdAt, expiresAt, await sha256(key), image?.bytes.length ?? 0);
    if (image) await saveImage(env, id, image, expiresAt);
    return { status: 201, body: { id, key, expiresAt, remaining: quota.remaining, resetAt: quota.resetAt } };
  } catch (err) {
    await quota.refund(); // листівка не збереглася, тож спробу повертаємо
    throw err;
  }
}

const imageKey = (id) => `img:${id}`;

async function checkRoom({ bytes, moving }, env) {
  const { used } = await env.DB.prepare('SELECT coalesce(sum(image_bytes), 0) AS used FROM cards WHERE image_bytes > 0').first();
  if (used + bytes.length > (moving ? ROOM.moving : ROOM.still)) throw new ApiError(503, 'storage_full');
}

/** Картинка лежить у KV і зникає сама разом зі строком листівки. */
async function saveImage(env, id, { type, bytes }, expiresAt) {
  try {
    await env.IMAGES.put(imageKey(id), bytes, { expiration: expiresAt, metadata: { type } });
  } catch (err) {
    await env.DB.prepare('DELETE FROM cards WHERE id = ?').bind(id).run();
    console.error('image save', String(err)); // найчастіше це денний ліміт записів у KV
    throw new ApiError(503, 'storage_full');
  }
}

/** Видаляє листівку той, у кого є ключ. Чужий ключ і чужий id відповідають однаково. */
async function deleteCard(id, request, env) {
  const { success } = await env.READ_LIMITER.limit({ key: clientIp(request) });
  if (!success) throw new ApiError(429, 'rate_limited');

  const key = request.headers.get('X-Card-Key') ?? '';
  const row = ID_PATTERN.test(id) && KEY_PATTERN.test(key)
    ? await env.DB.prepare('DELETE FROM cards WHERE id = ? AND delete_hash = ? RETURNING id').bind(id, await sha256(key)).first()
    : null;
  if (!row) throw new ApiError(404, 'not_found');
  await env.DB.prepare('DELETE FROM reports WHERE card_id = ?').bind(id).run().catch((err) => console.error('report delete', String(err)));
  // Без рядка в базі картинку вже не віддаємо; якщо KV не відповів, вона зникне зі строком
  await env.IMAGES.delete(imageKey(id)).catch((err) => console.error('image delete', String(err)));
  return { status: 200, body: { deleted: true } };
}

/** Чи відкрито російську для всіх. Ключ ставить адмінка, він зникає сам; зміну видно десь за хвилину. */
async function isRuOpen(request, env) {
  try {
    if (!(await env.READ_LIMITER.limit({ key: clientIp(request) })).success) return false;
    return Number(await env.IMAGES.get('open:ru')) > nowSeconds();
  } catch (err) {
    console.error('ru window', String(err));
    return false;
  }
}

/** Тіло [{ id, key }], відповідь { views: { id: кількість }, expires: { id: строк або null } }. Чужих і зниклих листівок у відповіді просто немає. */
async function readViews(request, env) {
  const { success } = await env.READ_LIMITER.limit({ key: clientIp(request) });
  if (!success) throw new ApiError(429, 'rate_limited');
  const list = parseJson(await readBytes(request, MAX_BODY_BYTES).then((blob) => blob.text()));
  if (!Array.isArray(list) || list.length > MAX_VIEWS) throw new ApiError(400, 'bad_list');
  const known = list.filter((c) => typeof c?.id === 'string' && typeof c.key === 'string' && ID_PATTERN.test(c.id) && KEY_PATTERN.test(c.key));
  if (!known.length) return { status: 200, body: { views: {}, expires: {} } };
  const pairs = await Promise.all(known.map(async ({ id, key }) => ({ id, hash: await sha256(key) })));
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.views, c.expires_at FROM json_each(?1) j
     JOIN cards c ON c.id = j.value ->> 'id' AND c.delete_hash = j.value ->> 'hash'
     WHERE c.expires_at IS NULL OR c.expires_at > ?2`
  ).bind(JSON.stringify(pairs), nowSeconds()).all();
  return { status: 200, body: { views: Object.fromEntries(results.map((row) => [row.id, row.views])), expires: Object.fromEntries(results.map((row) => [row.id, row.expires_at])) } };
}

/** Скарга: рахуємо причини, а хто поскаржився, не записуємо. На листівку припадає щонайбільше рядок на причину. */
async function reportCard(id, request, env) {
  const ip = clientIp(request);
  const { success } = await env.CREATE_LIMITER.limit({ key: `report:${ip}` });
  if (!success) throw new ApiError(429, 'rate_limited');
  const reason = parseJson(await readBytes(request, 1024).then((blob) => blob.text()))?.reason;
  if (!REPORT_REASONS.includes(reason)) throw new ApiError(400, 'bad_reason');
  if (!ID_PATTERN.test(id)) throw new ApiError(404, 'not_found');
  if (!(await env.WRITE_LIMITER.limit({ key: 'reports' })).success) throw new ApiError(429, 'rate_limited');
  const now = nowSeconds();
  const row = await env.DB.prepare(
    `INSERT INTO reports (card_id, reason, last_at)
     SELECT id, ?2, ?3 FROM cards WHERE id = ?1 AND (expires_at IS NULL OR expires_at > ?3)
     ON CONFLICT (card_id, reason) DO UPDATE SET count = count + 1, last_at = excluded.last_at
     RETURNING card_id`
  ).bind(id, reason, now).first();
  if (!row) throw new ApiError(404, 'not_found');
  return { status: 201, body: { reported: true } };
}

async function readImage(id, request, env) {
  if (!ID_PATTERN.test(id)) throw new ApiError(404, 'not_found');
  const { success } = await env.READ_LIMITER.limit({ key: clientIp(request) });
  if (!success) throw new ApiError(429, 'rate_limited');

  // Видалена чи прострочена листівка одразу забирає з собою і картинку
  const card = await env.DB.prepare('SELECT 1 FROM cards WHERE id = ? AND (expires_at IS NULL OR expires_at > ?)')
    .bind(id, nowSeconds()).first();
  const { value, metadata } = card ? await env.IMAGES.getWithMetadata(imageKey(id), 'arrayBuffer') : {};
  if (!value) throw new ApiError(404, 'not_found');
  return { status: 200, file: { value, type: metadata.type } };
}

const imageResponse = ({ value, type }, headers) =>
  new Response(value, {
    headers: {
      ...headers,
      'Content-Type': type,
      'Cache-Control': 'private, max-age=600',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  });

async function readCard(id, request, env, ctx) {
  if (!ID_PATTERN.test(id)) throw new ApiError(404, 'not_found');

  const { success } = await env.READ_LIMITER.limit({ key: clientIp(request) });
  if (!success) throw new ApiError(429, 'rate_limited');

  const row = await env.DB.prepare(
    `SELECT id, template_id, payload, created_at, expires_at FROM cards
     WHERE id = ? AND (expires_at IS NULL OR expires_at > ?)`
  ).bind(id, nowSeconds()).first();
  if (!row) throw new ApiError(404, 'not_found');

  // Автор позначає свої відкриття, щоб не накручувати лічильник самому собі
  if (!new URL(request.url).searchParams.has('own')) ctx.waitUntil(countView(id, request, env).catch((err) => console.error('views', String(err))));

  return {
    status: 200,
    body: {
      id: row.id,
      templateId: row.template_id,
      payload: JSON.parse(row.payload),
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    },
  };
}

/**
 * Кожен перегляд це запис у базу, а їх на день обмаль. Тому оновлення сторінки не рахуємо,
 * а загальну кількість записів за хвилину обмежуємо: інакше накруткою можна зупинити створення листівок.
 */
async function countView(id, request, env) {
  if (!(await env.VIEW_LIMITER.limit({ key: `${id}:${clientIp(request)}` })).success) return;
  if (!(await env.WRITE_LIMITER.limit({ key: 'views' })).success) return;
  await env.DB.prepare('UPDATE cards SET views = views + 1 WHERE id = ?').bind(id).run();
}

/** JSON, або форма з полями card (той самий JSON) та image, коли є своя картинка. */
async function readInput(request) {
  const type = request.headers.get('Content-Type') ?? '';
  if (/^application\/json\b/i.test(type)) {
    return { input: parseJson(await readBytes(request, MAX_BODY_BYTES).then((blob) => blob.text())), upload: null };
  }
  if (!/^multipart\/form-data\b/i.test(type)) throw new ApiError(415, 'json_required');

  // Форму браузер завжди шле з довжиною; без неї розбирати наосліп не будемо
  const length = Number(request.headers.get('Content-Length'));
  if (!length) throw new ApiError(411, 'length_required');
  if (length > MAX_FORM_BYTES) throw new ApiError(413, 'too_large');
  let form;
  try {
    form = await request.formData();
  } catch {
    throw new ApiError(400, 'bad_form');
  }
  const card = form.get('card');
  const image = form.get('image');
  if (typeof card !== 'string') throw new ApiError(400, 'bad_form');
  if (card.length > MAX_BODY_BYTES) throw new ApiError(413, 'too_large');
  return {
    input: parseJson(card),
    upload: image && typeof image !== 'string' ? new Uint8Array(await image.arrayBuffer()) : null,
  };
}

async function readBytes(request, max) {
  if (Number(request.headers.get('Content-Length') ?? 0) > max) throw new ApiError(413, 'too_large');
  // Content-Length можна не надіслати, тому рахуємо байти під час читання.
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > max) throw new ApiError(413, 'too_large');
    chunks.push(chunk);
  }
  return new Blob(chunks);
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, 'bad_json');
  }
}

async function verifyTurnstile(token, request, env) {
  if (typeof token !== 'string' || !token || token.length > 2048) throw new ApiError(403, 'captcha_failed');

  let result;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: env.TURNSTILE_SECRET,
        response: token,
        remoteip: request.headers.get('CF-Connecting-IP') ?? undefined,
      }),
      signal: AbortSignal.timeout(8000),
    });
    result = await response.json();
  } catch (err) {
    console.error('turnstile', String(err));
    throw new ApiError(503, 'captcha_unavailable');
  }

  const hostnames = csv(env.TURNSTILE_HOSTNAMES);
  if (!result.success || (hostnames.length && !hostnames.includes(result.hostname))) {
    console.warn('turnstile rejected', JSON.stringify(result['error-codes'] ?? []), result.hostname);
    throw new ApiError(403, 'captcha_failed');
  }
}

async function quotaOf(ip, env) {
  const day = new Date().toISOString().slice(0, 10);
  return {
    limit: positiveInt(env.GUEST_DAILY_LIMIT, 1), day,
    hash: await hashIp(ip, day, env.TURNSTILE_SECRET),
    resetAt: Date.parse(`${day}T00:00:00Z`) / 1000 + DAY,
  };
}

async function readLimit(request, env) {
  if (!env.TURNSTILE_SECRET) throw new ApiError(503, 'not_configured');
  const ip = clientIp(request);
  if (!(await env.READ_LIMITER.limit({ key: ip })).success) throw new ApiError(429, 'rate_limited');
  const { limit, day, hash, resetAt } = await quotaOf(ip, env);
  const row = await env.DB.prepare('SELECT used FROM daily_quota WHERE day = ? AND ip_hash = ?').bind(day, hash).first();
  return { status: 200, body: { remaining: Math.max(0, limit - (row?.used ?? 0)), resetAt } };
}

/** Атомарно займає одну денну спробу: два одночасні запити не пройдуть обидва. */
async function takeDailyQuota(ip, env) {
  const { limit, day, hash, resetAt } = await quotaOf(ip, env);

  const row = await env.DB.prepare(
    `INSERT INTO daily_quota (day, ip_hash, used) VALUES (?1, ?2, 1)
     ON CONFLICT (day, ip_hash) DO UPDATE SET used = used + 1 WHERE used < ?3
     RETURNING used`
  ).bind(day, hash, limit).first();

  if (!row) throw new ApiError(429, 'daily_limit', { resetAt });

  return {
    resetAt,
    remaining: Math.max(0, limit - row.used),
    refund: () =>
      env.DB.prepare('UPDATE daily_quota SET used = used - 1 WHERE day = ? AND ip_hash = ?')
        .bind(day, hash).run().catch((err) => console.error('refund', String(err))),
  };
}

async function insertCard(env, templateId, payload, createdAt, expiresAt, deleteHash, imageBytes) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = randomId();
    const row = await env.DB.prepare(
      `INSERT INTO cards (id, owner_id, template_id, payload, created_at, expires_at, delete_hash, image_bytes)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id`
    ).bind(id, templateId, payload, createdAt, expiresAt, deleteHash, imageBytes).first();
    if (row) return row.id;
  }
  throw new Error('could not allocate a card id');
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));

function randomId() {
  let id = '';
  while (id.length < ID_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      // Відкидаємо хвіст діапазону, щоб усі символи були рівноймовірні
      if (byte < 248 && id.length < ID_LENGTH) id += ID_ALPHABET[byte % 31];
    }
  }
  return id;
}

/** Для IPv6 беремо /64: в межах своєї підмережі адресу можна змінювати безкінечно. */
function clientIp(request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = ip.includes('::') ? Array(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
  return [...left, ...zeros, ...right].slice(0, 4).map((h) => h.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

async function hashIp(ip, day, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`yourcards-quota:${day}:${ip}`));
  return hex(new Uint8Array(mac).slice(0, 16));
}
