// Усі звернення до Cloudflare Worker API.
import { API_BASE } from './config.js';

export class ApiError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

async function request(path, options, timeout = 15000) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch {
    throw new ApiError('network');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.error ?? 'server_error', body);
  return body;
}

/** image: Blob зі своєю картинкою або null */
export function createCard(templateId, payload, turnstileToken, image) {
  const card = JSON.stringify({ templateId, payload, turnstileToken });
  if (!image) return request('/api/cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: card });
  const body = new FormData();
  body.set('card', card);
  body.set('image', image, 'image');
  return request('/api/cards', { method: 'POST', body }, 120000);
}

/** key сервер віддає лише раз, під час створення; він лежить у браузері автора. */
export const deleteCard = (id, key) =>
  request(`/api/cards/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'X-Card-Key': key } });

export const reportCard = (id, reason) =>
  request(`/api/cards/${encodeURIComponent(id)}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });

/** Своя картинка, GIF чи відео з листівки. */
export async function getImage(id) {
  const response = await fetch(`${API_BASE}/api/cards/${encodeURIComponent(id)}/image`, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new ApiError('not_found');
  return response.blob();
}

/** own: листівку відкриває сам автор, такий перегляд не рахується. */
export const getCard = (id, own) => request(`/api/cards/${encodeURIComponent(id)}${own ? '?own' : ''}`);

/** cards: [{ id, key }]. Повертає { views: { id: скільки разів відкрили }, expires: { id: строк або null } }. */
export const getViews = (cards) =>
  request('/api/views', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cards.map(({ id, key }) => ({ id, key }))) });

/** Скільки спроб лишилося сьогодні: { remaining, resetAt } */
export const getLimit = () => request('/api/limit', { cache: 'no-store' });

/** { lang: мова за країною або null, ru: чи показувати тут російську } */
export const getLocale = () => request('/api/locale', {}, 1200);
