// Складає готові сторінки: для посилань (uk/flowers.html), головну трьома мовами, сторінки за приводами, приватність і карту сайту.
// Запуск після змін у card.html, index.html чи текстах: npm run pages
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LANGS, TEMPLATE_IDS } from '../assets/templates.js';
import { SITE } from '../src/config.js';
import { CARD, LINK, LANG_FULL, LANG_NAMES, SLUG, UI } from '../src/i18n.js';
import { LANDING, LANDING_UI } from './landing.js';
import { PRIVACY } from './privacy.js';

const root = new URL('../', import.meta.url);
const FOUND = LANGS.filter((lang) => lang !== 'ru'); // російські сторінки поза дозволеними країнами закриті, тому пошуку їх не пропонуємо
const API = 'https://yourcards-api.yourcards-api.workers.dev';
const opening = (lang) => `<html lang="${lang}"${lang === 'ru' ? ' class="waits"' : ''}>`;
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

const DISCORD = '<a href="https://discord.com/users/991689794742669405" rel="noopener">Discord</a>';

/** Сторінки приватності. Адреси мовних версій указують одна на одну. */
export function privacyPages() {
  return LANGS.map((lang) => {
    const t = PRIVACY[lang];
    const text = t.sections.map(([name, lines]) => `    <h2>${escape(name)}</h2>\n${lines.map((line) => `    <p>${escape(line).replace('[Discord]', DISCORD)}</p>\n`).join('')}`).join('');
    return { path: `${lang}/privacy.html`, html: `<!DOCTYPE html>
${opening(lang)}
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; connect-src ${API}; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
  <title>${escape(t.title)}: YourCards</title>
  <meta name="description" content="${escape(t.description)}">
  <link rel="canonical" href="${SITE}/${lang}/privacy">
${alternates(lang, (other) => `${other}/privacy`)}  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../assets/fonts.css">
  <link rel="stylesheet" href="../assets/style.css">
  <script type="module" src="../src/gate.js"></script>
</head>
<body>
${header(lang, (other) => `../${other}/privacy`)}
  <main class="credits credits--text">
    <h1>${escape(t.title)}</h1>
    <p>${escape(t.description)}</p>
${text}    <p>${escape(t.contact)}: ${DISCORD} (${escape(t.first)}), <a href="mailto:mtq.rust@gmail.com">mtq.rust@gmail.com</a></p>
    <p class="credits__date">${escape(t.updated)}</p>
  </main>
</body>
</html>
` };
  });
}

/** Шапка з логотипом і мовами: однакова на всіх сторінках. */
const header = (lang, addressOf) => `  <header class="top">
    <a class="logo" href="./"><img src="../assets/favicon.svg" alt="" width="30" height="36">YourCards</a>
    <nav class="langs" aria-label="${escape(UI[lang].langLabel)}">${LANGS.map((other) => `<a href="${addressOf(other)}" lang="${other}" hreflang="${other}" title="${LANG_FULL[other]}"${other === lang ? ' aria-current="page"' : ''}>${LANG_NAMES[other]}</a>`).join('')}</nav>
  </header>`;

const alternates = (lang, addressOf) => (FOUND.includes(lang)
  ? FOUND.map((other) => `  <link rel="alternate" hreflang="${other}" href="${SITE}/${addressOf(other)}">\n`).join('') : '');

const change = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`немає «${from}»`);
  return html.replaceAll(from, to);
};

const kindLinks = (lang, skip) => TEMPLATE_IDS.filter((id) => id !== skip).map((id) => `<li><a href="${SLUG[lang][id]}">${escape(skip ? LANDING[lang][id].name : UI[lang][`t_${id}`])}</a></li>`).join('');

/** Головна кожною мовою: uk/, ru/, en/. Це index.html, у якому текст уже перекладено, щоб його бачив пошук. */
export function homePages() {
  const source = readFileSync(new URL('index.html', root), 'utf8');
  return LANGS.map((lang) => {
    const t = UI[lang];
    let html = change(source, '<html lang="uk" class="waits">', opening(lang).replace('>', ` data-lang="${lang}">`));
    if (!FOUND.includes(lang)) html = html.replace(/ *<link rel="alternate"[^>]*>\n/g, '');
    html = html.replace(/(<[^>]*\bdata-t="(\w+)"[^>]*>)[^<]*/g, (_, tag, key) => {
      if (t[key] === undefined) throw new Error(`немає тексту ${lang}.${key}`);
      return tag + escape(t[key]);
    });
    html = html.replace(/<title>[^<]*/, () => `<title>${escape(t.pageTitle)}`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, tag) => tag + escape(t.pageText))
      .replace(/(<meta property="og:title" content=")[^"]*/, (_, tag) => tag + escape(t.headline))
      .replace(/(<meta property="og:description" content=")[^"]*/, (_, tag) => tag + escape(t.lead));
    html = change(html, `<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}/${lang}/">`);
    for (const local of ['href="assets/', 'src="assets/', 'src="src/', 'href="credits.html"']) html = change(html, local, local.replace('="', '="../'));
    html = change(html, 'href="uk/privacy"', 'href="privacy"');
    html = change(html, 'id="kinds"></ul>', `id="kinds">${kindLinks(lang)}</ul>`);
    return { path: `${lang}/index.html`, html };
  });
}

/** Сторінки за приводами: опис, жива листівка й готові тексти. Саме їх знаходять у пошуку. */
export function landingPages() {
  return LANGS.flatMap((lang) => TEMPLATE_IDS.map((id) => {
    const t = LANDING[lang][id];
    const u = LANDING_UI[lang];
    const list = (tag, items, cls = '') => `<${tag}${cls}>\n${items.map((item) => `          <li>${item}</li>\n`).join('')}        </${tag}>`;
    const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'YourCards', item: `${SITE}/${lang}/` },
      { '@type': 'ListItem', position: 2, name: t.name, item: `${SITE}/${lang}/${SLUG[lang][id]}` },
    ] };
    return { path: `${lang}/${SLUG[lang][id]}.html`, html: `<!DOCTYPE html>
${opening(lang)}
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src ${API}; base-uri 'none'; form-action 'none'; object-src 'none'">
  <title>${escape(t.title)}</title>
  <meta name="description" content="${escape(t.description)}">
  <link rel="canonical" href="${SITE}/${lang}/${SLUG[lang][id]}">
${alternates(lang, (other) => `${other}/${SLUG[other][id]}`)}  <meta property="og:title" content="${escape(t.title)}">
  <meta property="og:description" content="${escape(t.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${lang}/${SLUG[lang][id]}">
  <meta property="og:image" content="${SITE}/assets/og/${lang}-${id}.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#d5e3f4" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121936" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../assets/fonts.css">
  <link rel="stylesheet" href="../assets/card.css">
  <link rel="stylesheet" href="../assets/style.css">
  <script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, '\\u003c')}</script>
  <script type="module" src="../src/landing.js"></script>
</head>
<body>
${header(lang, (other) => `../${other}/${SLUG[other][id]}`)}

  <main class="landing">
    <div class="landing__head">
      <h1>${escape(t.name)}</h1>
      <p>${escape(t.lead)}</p>
      <div class="landing__make"><a class="btn" href="./?t=${id}">${escape(u.make)}</a><span>${escape(u.free)}</span></div>
    </div>
    <div class="landing__demo">
      <div class="landing__card" id="demo" data-template="${id}"><img src="../assets/og/${lang}-${id}.jpg" alt="${escape(t.name)}" width="1200" height="630"></div>
      <p>${escape(u.demo)}</p>
    </div>
    <div class="landing__text">
      <section>
        <h2>${escape(u.inside)}</h2>
        ${list('ul', t.inside.map(escape))}
      </section>
      <section>
        <h2>${escape(u.wishes)}</h2>
        <p>${escape(u.wishesLead)}</p>
        ${list('ul', t.wishes.map((wish) => `<a class="wish" href="./?t=${id}">${escape(wish)}</a>`), ' class="wishes"')}
      </section>
      <section>
        <h2>${escape(u.how)}</h2>
        ${list('ol', u.steps.map(escape))}
      </section>
      <section>
        <h2>${escape(u.other)}</h2>
        <ul class="about__kinds">${kindLinks(lang, id)}</ul>
      </section>
    </div>
  </main>

  <footer class="foot">
    <section>
      <h2>YourCards</h2>
      <p>${escape(UI[lang].footRights)}</p>
      <a href="./">${escape(u.home)}</a>
      <a href="privacy">${escape(UI[lang].privacy)}</a>
    </section>
  </footer>
</body>
</html>
` };
  }));
}

/** Карта сайту для пошуковиків: лише сторінки, які варто знаходити. Самі листівки сюди не потрапляють. */
export function sitemap() {
  const groups = [(lang) => `${lang}/`, ...TEMPLATE_IDS.map((id) => (lang) => `${lang}/${SLUG[lang][id]}`), (lang) => `${lang}/privacy`];
  const entry = (address, links) => `  <url><loc>${SITE}/${address}</loc>${links}</url>\n`;
  const links = (group) => FOUND.map((lang) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}/${group(lang)}"/>`).join('');
  return { path: 'sitemap.xml', html: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entry('', '')}${groups.map((group) => FOUND.map((lang) => entry(group(lang), links(group))).join('')).join('')}</urlset>
` };
}

/** Для пошукових ботів. Листівки тут не закриті: на них стоїть noindex, і бот має змогу його прочитати. */
export const robots = () => ({ path: 'robots.txt', html: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` });

export const everything = () => [...pages(), ...privacyPages(), ...homePages(), ...landingPages(), sitemap(), robots()];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const { path, html } of everything()) {
    if (path.includes('/')) mkdirSync(new URL(`${path.split('/')[0]}/`, root), { recursive: true });
    writeFileSync(fileURLToPath(new URL(path, root)), html);
  }
}
