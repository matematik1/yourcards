# YourCards: нотатки для розробки

Конструктор інтерактивних листівок: обираєш шаблон, пишеш кілька слів, отримуєш коротке посилання.

Сайт: https://matematik1.github.io/yourcards/

## Як це влаштовано

```
index.html ──POST /api/cards──▶ Cloudflare Worker ──▶ D1
card.html  ──GET /api/cards/:id─▶       │
(GitHub Pages)                          └─▶ Turnstile siteverify
```

| Шлях | Що там |
|---|---|
| `index.html`, `src/app.js` | конструктор |
| `card.html`, `src/viewer.js` | сторінка отримувача |
| `src/card.js`, `src/effects.js` | рендер листівки та анімації, спільні для прев'ю й отримувача |
| `uk/`, `ru/`, `en/` | сторінки посилань на кшталт `uk/flowers?id=…`: той самий вміст, що в `card.html`, але зі своєю назвою й картинкою для чатів. Їх створює `npm run pages`, картинки в `assets/og/` знімає `tools/og.sh` з `tests/og.html` |
| `src/games.js` | екрани перед листівкою: перший екран і міні-ігри (загадки, слово з кульок, пазл, пари, «спіймай») |
| `src/save.js` | зберігає фінальну листівку картинкою |
| `src/qr.js`, `src/vendor/uqr.js` | QR-код із фонами (бібліотека uqr, MIT) |
| `src/photo.js`, `src/image.js` | своя картинка: підготовка в браузері та перевірка й очищення на сервері |
| `src/db.js`, `src/config.js` | запити до API та публічні налаштування |
| `src/i18n.js` | тексти українською, російською та англійською |
| `src/validate.js` | перевірка даних, спільна для браузера і Worker |
| `assets/templates.js` | whitelist шаблонів, полів, тем і лімітів довжини |
| `assets/art.js`, `assets/card.css` | ілюстрації та кольорові теми |
| `assets/characters/`, `assets/emoji/` | персонажі та смайлики; автори персонажів у `credits.html`, решта з Fluent Emoji (Microsoft, MIT, текст ліцензії в `assets/LICENSE-fluent-emoji.txt`) |
| `assets/flowers/` | квіти й зелень, вирізані з фото; розміри для них записано в `HEADS`, а вази й обгортки у `VESSELS` (`assets/art.js`) |
| `assets/scenes/` | 3D-сцени з Blender: торт, гуска, ялинка, вази, стебла, фони. Координати ваз і лампочок лежать в `assets/scene-data.js` |
| `credits.html` | автори й ліцензії персонажів і фото; нового героя чи квітку треба додати і сюди. Міку, Рін, Лен, Лука, Кайто і Мейко мають ліцензію CC BY-NC: якщо на сайті зʼявиться реклама чи оплата, їх треба прибрати |
| `worker/` | API, міграції D1, налаштування Cloudflare |

База D1, а не KV: денний ліміт потребує атомарного лічильника, якого KV не має.

## Захист

- Turnstile перевіряється на сервері, токен одноразовий.
- До 5 спроб створення на хвилину з однієї IP (Rate Limiting binding).
- Обмежена кількість листівок на добу з однієї IP (зараз 3). У базі лежить HMAC адреси, а не сама адреса, і зберігається до трьох діб.
- `templateId` і всі поля лише з whitelist, невідомі поля відхиляються, тіло запиту до 16 КБ.
- Своя картинка: лише PNG, JPEG або WebP до 400 КБ і 1024 px, перевірка за вмістом файла, метадані (EXIF, GPS) видаляються. Лежить у KV і зникає разом зі строком листівки.
- Запити з чужих `Origin` отримують 403.
- Користувацький текст потрапляє на сторінку тільки через `textContent`, додатково стоїть CSP.

Мобільні оператори часто дають одну IP багатьом людям. Якщо користувачі скаржитимуться на ліміт, збільш ліміт.

Щоб змінити ліміт, постав однакове число `GUEST_DAILY_LIMIT` у `worker/wrangler.jsonc` і `src/config.js`, запуш і виконай `npm run deploy` у `worker/`.

## Локальний запуск

Потрібен Node.js 22+.

```
cd worker
npm install
cp .dev.vars.example .dev.vars
npm run migrate:local
npm run dev
```

В іншому терміналі з кореня: `npm start`, далі http://localhost:8080.

Тести: `npm test` (валідація) і `npm run test:api` (потрібен запущений Worker).
Усі шаблони поруч: http://localhost:8080/tests/gallery.html, QR-коди: http://localhost:8080/tests/qr.html. Параметри галереї `?stage=final&lang=en&long&t=0&hero=fox&effect=stars&motion=swirl&games=memory,riddles&age=30&cover=0`.
Усі кроки створення: http://localhost:8080/tests/steps.html?template=flowers, букети: http://localhost:8080/tests/bouquets.html
Сайт у розмірі телефона: http://localhost:8080/tests/phone.html?u=/index.html

## Деплой Worker

```
cd worker
npx wrangler login
npx wrangler d1 create yourcards      # database_id вписати у wrangler.jsonc
npx wrangler kv namespace create yourcards-images   # id вписати у wrangler.jsonc
npm run migrate
npx wrangler secret put TURNSTILE_SECRET
npm run deploy
```

Команду `secret put` виконуй у власному терміналі: вона запитає Secret Key віджета.

Адресу Worker і site key Turnstile треба вказати в `src/config.js`, адресу також у `connect-src` в `index.html` та `card.html`.
Сайт публікує GitHub Pages із гілки `main`.

## Видалити листівку

Автор видаляє свою листівку сам у списку «Твої листівки»: ключ для цього лежить у його браузері, а в базі є лише SHA-256 ключа.

Якщо хтось поскаржився на вміст, виконай у `worker/` (id стоїть у посиланні). Картинка перестане відкриватися одразу разом із листівкою; у кеші браузера вона може лишитися до години.

```
npx wrangler d1 execute yourcards --remote --command "DELETE FROM cards WHERE id = 'ID'"
```

## Новий шаблон

1. Опиши поля й теми в `assets/templates.js`.
2. Намалюй SVG в `assets/art.js` і додай теми в `assets/card.css`.
3. Додай сцену в `SCENES` у `src/card.js`.
4. Додай тексти трьома мовами в `src/i18n.js`: назву `t_<id>`, теми `theme_<id>`, `defaults`, `phrases`.
5. Додай тло `assets/scenes/bg-<тема>.webp`, назву для чатів у `LINK` (`src/i18n.js`), запусти `npm run pages` і `tools/og.sh`.
6. Задеплой Worker: він тримає власну копію whitelist.

## Далі

Акаунти з трьома безстроковими листівками. Колонка `owner_id`, індекс по ній і `expires_at = NULL` уже є у схемі.

## Мова сайту й свої персонажі

- Живі стікери (`LIVE_HEROES`) мають два файли в `assets/characters/`: заставку `.webp` 320×320 і беззвучне відео `.mp4` 480×480. Джерела вказані в `credits.html`.
- Поле `heroPlace` є там, де в листівці живе свій звір (`months`, `love`, `sorry`): `scene` ставить персонажа замість нього, `beside` поруч, і тоді слова листівки каже персонаж.
- Скільки разів відкрили листівку, автор бачить у «Твоїх листівках»: `POST /api/views` віддає лічильники лише за ключами цих листівок. Відкриття з браузера автора (`?own`) і повтори протягом хвилини не рахуються.
- Типову мову визначає країна відвідувача: `GET /api/locale` віддає `uk` для України, `ru` для країн СНД, `en` для решти (правило в `src/locale.js`). Країну ніхто не записує. Мова, вибрана вручну, завжди головніша. Російську (`ru: true`) видно лише там, де вона типова, або поки в KV є ключ `open:ru`; тому російських сторінок немає в `sitemap.xml` (`src/region.js`, `src/gate.js`).
- Свої картинки автора лежать лише в його браузері (`src/shelf.js`, IndexedDB); на сервер іде тільки та, яку вибрали для листівки. Однотонне тло прибирає `src/photo.js`.
