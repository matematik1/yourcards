// Типова мова сайту за країною відвідувача. Країну визначає Cloudflare, ми її не зберігаємо.
const RU = ['RU', 'BY', 'KZ', 'KG', 'TJ', 'TM', 'UZ', 'AM', 'AZ', 'MD'];

/** @returns {'uk'|'ru'|'en'|null} null: країна невідома, тоді вирішує мова браузера */
export function langByCountry(country) {
  if (!/^[A-Z]{2}$/.test(country ?? '') || country === 'XX') return null;
  if (country === 'UA') return 'uk';
  return RU.includes(country) ? 'ru' : 'en';
}
