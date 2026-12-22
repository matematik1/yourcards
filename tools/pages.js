// Сторінки для посилань: uk/flowers.html тощо. Уміст той самий, що в card.html, але в кожної своя назва й картинка для чатів.
// Запуск після змін у card.html чи текстах LINK: npm run pages
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LANGS, TEMPLATE_IDS } from '../assets/templates.js';
import { CARD, LINK } from '../src/i18n.js';

const SITE = 'https://matematik1.github.io/yourcards';
const root = new URL('../', import.meta.url);
const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function pages() {
  const source = readFileSync(new URL('card.html', root), 'utf8');
  const change = (html, from, to) => {
    if (!html.includes(from)) throw new Error(`card.html: немає «${from}»`);
    return html.replaceAll(from, to);
  };
  return LANGS.flatMap((lang) => TEMPLATE_IDS.map((id) => {
    const title = escape(LINK[lang][id]);
    let html = change(source, '<html lang="uk">', `<html lang="${lang}">`);
    html = change(html, '<title>Для тебе листівка</title>', `<title>${title}</title>`);
    html = change(html, '<meta property="og:title" content="Для тебе листівка">', `<meta property="og:title" content="${title}">`);
    html = change(html, '<meta property="og:description" content="Відкрий і торкнись.">', `<meta property="og:description" content="${escape(CARD[lang].shareText)}">`);
    html = change(html, `${SITE}/assets/og.png`, `${SITE}/assets/og/${lang}-${id}.jpg`);
    for (const local of ['href="assets/', 'src="src/']) html = change(html, local, local.replace('="', '="../'));
    html = change(html, 'href="./"', 'href="../"');
    return { path: `${lang}/${id}.html`, html };
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const { path, html } of pages()) {
    mkdirSync(new URL(`${path.split('/')[0]}/`, root), { recursive: true });
    writeFileSync(fileURLToPath(new URL(path, root)), html);
  }
}
