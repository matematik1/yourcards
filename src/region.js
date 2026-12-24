// Де яку мову показувати. Російська є лише там, де вона типова за країною (список у locale.js),
// або поки її відкрито для всіх в адмінці. Решта відвідувачів її не бачить.
import { getLocale } from './db.js';

const KEY = 'yc_region';
const FRESH = 60000; // хвилину не питаємо сервер знову: сторінки відкриваються без паузи
let asked;

/** @returns {Promise<{lang: 'uk'|'ru'|'en'|null, ru: boolean}>} lang null: країна невідома, російської теж не показуємо */
export function region() {
  asked ??= (async () => {
    try {
      const known = JSON.parse(sessionStorage.getItem(KEY));
      if (known && Date.now() - known.at < FRESH) return known;
    } catch { /* приватний режим */ }
    const place = await getLocale().catch(() => null);
    if (!place) return { lang: null, ru: false };
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...place, at: Date.now() })); } catch { /* приватний режим */ }
    return place;
  })();
  return asked;
}
