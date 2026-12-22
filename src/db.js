// Усі звернення до Cloudflare Worker API.
import { API_BASE } from './config.js';

export class ApiError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ApiError('network');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.error ?? 'server_error', body);
  return body;
}

export const createCard = (templateId, payload, turnstileToken) =>
  request('/api/cards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ templateId, payload, turnstileToken }),
  });

export const getCard = (id) => request(`/api/cards/${encodeURIComponent(id)}`);
