// Текст сторінок приватності: uk/privacy.html, ru/privacy.html, en/privacy.html. Після змін: npm run pages
export const PRIVACY = {
  uk: {
    title: 'Приватність',
    description: 'Що YourCards зберігає, як довго, хто це бачить і як видалити листівку чи поскаржитися.',
    sections: [
      ['Що ми зберігаємо', ['Текст листівки, імена, вибране оформлення і твою картинку, якщо вона є. Усе це лежить на серверах Cloudflare.', 'З фото, GIF і відео прибираємо приховані дані, зокрема місце зйомки, а з відео ще й звук.', 'Через 30 днів листівка й картинка видаляються самі. Виняток: листівка, яку власник сайту зробив безстроковою. Її автор і власник можуть видалити будь-коли.', 'Чернетка, свої персонажі та список «Твої листівки» лежать лише у твоєму браузері.']],
      ['Хто бачить листівку', ['Кожен, у кого є посилання. Не пиши в листівці паролів, адрес чи номерів карток.', 'Власник сайту може переглянути завантажені картинки, щоб прибрати заборонене.', 'У пошуку листівки не зʼявляються.']],
      ['Що з IP-адресою', ['Щоб рахувати денний ліміт, адреса перетворюється на код, з якого її не дізнатися. Код міняється щодня і зникає за кілька днів.', 'Cloudflare, де працює сервер, кілька днів зберігає технічні журнали запитів. У них може бути й адреса.', 'Перевірку «ви не робот» теж робить Cloudflare. Фото автора на головній вантажиться з GitHub.']],
      ['Чого немає', ['Реклами, реєстрації та лічильників відвідувань. Для кожної листівки рахуємо лише кількість відкриттів: її бачать автор листівки й власник сайту, а хто відкривав, не записуємо.']],
      ['Як видалити листівку', ['Відкрий головну сторінку в тому самому браузері й натисни «Видалити» у списку «Твої листівки». Якщо список зник, напиши нам і додай посилання.']],
      ['Як поскаржитися', ['Унизу кожної листівки є «Поскаржитися». Ми записуємо лише причину й кількість скарг, а хто скаржився, не знаємо.', 'Якщо в листівці твоє фото без дозволу або щось небезпечне, напиши мені в [Discord] і додай посилання: там черга пріоритетна, відповідь буде швидше. Можна й на пошту.']],
    ],
    contact: 'Звʼязок', first: 'відповідаю швидше', home: 'Зробити листівку', updated: 'Оновлено 24 грудня 2026 року',
  },
  ru: {
    title: 'Приватность',
    description: 'Что YourCards хранит, как долго, кто это видит и как удалить открытку или пожаловаться.',
    sections: [
      ['Что мы храним', ['Текст открытки, имена, выбранное оформление и твою картинку, если она есть. Всё это лежит на серверах Cloudflare.', 'Из фото, GIF и видео убираем скрытые данные, в том числе место съёмки, а из видео ещё и звук.', 'Через 30 дней открытка и картинка удаляются сами. Исключение: открытка, которую владелец сайта сделал бессрочной. Её автор и владелец могут удалить в любой момент.', 'Черновик, свои персонажи и список «Твои открытки» лежат только в твоём браузере.']],
      ['Кто видит открытку', ['Каждый, у кого есть ссылка. Не пиши в открытке паролей, адресов или номеров карт.', 'Владелец сайта может посмотреть загруженные картинки, чтобы убрать запрещённое.', 'В поиске открытки не появляются.']],
      ['Что с IP-адресом', ['Чтобы считать дневной лимит, адрес превращается в код, из которого его не узнать. Код меняется каждый день и исчезает через несколько дней.', 'Cloudflare, где работает сервер, несколько дней хранит технические журналы запросов. В них может быть и адрес.', 'Проверку «вы не робот» тоже делает Cloudflare. Фото автора на главной загружается с GitHub.']],
      ['Чего нет', ['Рекламы, регистрации и счётчиков посещений. Для каждой открытки считаем только количество открытий: его видят автор открытки и владелец сайта, а кто открывал, не записываем.']],
      ['Как удалить открытку', ['Открой главную страницу в том же браузере и нажми «Удалить» в списке «Твои открытки». Если список пропал, напиши нам и добавь ссылку.']],
      ['Как пожаловаться', ['Внизу каждой открытки есть «Пожаловаться». Мы записываем только причину и количество жалоб, а кто жаловался, не знаем.', 'Если в открытке твоё фото без разрешения или что-то опасное, напиши мне в [Discord] и добавь ссылку: там очередь приоритетная, ответ будет быстрее. Можно и на почту.']],
    ],
    contact: 'Связь', first: 'отвечаю быстрее', home: 'Сделать открытку', updated: 'Обновлено 24 декабря 2026 года',
  },
  en: {
    title: 'Privacy',
    description: 'What YourCards stores, for how long, who can see it, and how to delete or report a card.',
    sections: [
      ['What we store', ['The card text, the names, the design you chose and your picture, if you added one. All of it sits on Cloudflare servers.', 'We strip hidden data from photos, GIFs and videos, including where they were taken, and remove the sound from videos.', 'After 30 days the card and the picture are deleted automatically. The exception is a card the site owner has set to have no end date. Its author and the owner can delete it at any time.', 'Your draft, your own characters and the “Your cards” list stay only in your browser.']],
      ['Who can see a card', ['Anyone who has the link. Do not put passwords, addresses or card numbers in it.', 'The site owner can look at uploaded pictures in order to remove anything prohibited.', 'Cards do not appear in search engines.']],
      ['What happens to your IP address', ['To count the daily limit, the address is turned into a code that does not reveal it. The code changes every day and is gone within a few days.', 'Cloudflare, which runs the server, keeps technical request logs for a few days. They may include the address.', 'Cloudflare also runs the “not a robot” check. The author photo on the home page loads from GitHub.']],
      ['What we do not have', ['No ads, no sign-up, no visitor tracking. For each card we count only how many times it was opened. The card’s author and the site owner can see that number, but we do not record who opened it.']],
      ['How to delete a card', ['Open the home page in the same browser and press “Delete” in the “Your cards” list. If the list is gone, write to us and include the link.']],
      ['How to report a card', ['Every card has “Report” at the bottom. We record only the reason and the number of reports, never who sent them.', 'If a card shows your photo without permission or something dangerous, message me on [Discord] with the link: that queue has priority, so you will get an answer sooner. Email works too.']],
    ],
    contact: 'Contact', first: 'faster replies', home: 'Make a card', updated: 'Updated on 24 December 2026',
  },
};
