// Публічні налаштування фронтенду. Секретів тут немає і бути не може.
const local = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);

// Адреса сайту. Якщо зʼявиться свій домен: змінити тут, у card.html, index.html і ALLOWED_ORIGINS сервера, потім npm run pages
export const SITE = 'https://matematik1.github.io/yourcards';

export const API_BASE = local ? 'http://localhost:8787' : 'https://yourcards-api.yourcards-api.workers.dev';

// Site key Turnstile публічний за задумом. Локально стоїть тестовий ключ Cloudflare.
export const TURNSTILE_SITE_KEY = local ? '1x00000000000000000000AA' : '0x4AAAAAAG8NMslTgad28sUw';

// Лише для підпису під кнопкою. Справжній ліміт стоїть у worker/wrangler.jsonc (GUEST_DAILY_LIMIT).
export const GUEST_DAILY_LIMIT = 3;
