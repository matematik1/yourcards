// Сторінки для посилань: uk/flowers.html тощо. Уміст той самий, що в card.html, але в кожної своя назва й картинка для чатів.
// Запуск після змін у card.html чи текстах LINK: npm run pages
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LANGS, TEMPLATE_IDS } from '../assets/templates.js';
import { SITE } from '../src/config.js';
import { CARD, LINK } from '../src/i18n.js';
import { PRIVACY } from './privacy.js';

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
    for (const local of ['href="assets/', 'src="src/', 'href="uk/']) html = change(html, local, local.replace('="', '="../'));
    html = change(html, 'href="./"', 'href="../"');
    return { path: `${lang}/${id}.html`, html };
  }));
}

/** Сторінки приватності. Адреси мовних версій указують одна на одну. */
export function privacyPages() {
  return LANGS.map((lang) => {
    const t = PRIVACY[lang];
    const text = t.sections.map(([name, lines]) => `    <h2>${escape(name)}</h2>\n${lines.map((line) => `    <p>${escape(line)}</p>\n`).join('')}`).join('');
    return { path: `${lang}/privacy.html`, html: `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
  <title>${escape(t.title)}: YourCards</title>
  <meta name="description" content="${escape(t.description)}">
  <link rel="canonical" href="${SITE}/${lang}/privacy.html">
${LANGS.map((other) => `  <link rel="alternate" hreflang="${other}" href="${SITE}/${other}/privacy.html">`).join('\n')}
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../assets/fonts.css">
  <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
  <main class="credits credits--text">
    <p><a href="../">YourCards</a></p>
    <h1>${escape(t.title)}</h1>
    <p>${escape(t.description)}</p>
${text}    <p>${escape(t.contact)}: <a href="mailto:mtq.rust@gmail.com">mtq.rust@gmail.com</a></p>
    <p class="credits__date">${escape(t.updated)}</p>
  </main>
</body>
</html>
` };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const { path, html } of [...pages(), ...privacyPages()]) {
    mkdirSync(new URL(`${path.split('/')[0]}/`, root), { recursive: true });
    writeFileSync(fileURLToPath(new URL(path, root)), html);
  }
}
