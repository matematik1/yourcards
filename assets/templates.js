// Єдине джерело правди про шаблони: цей файл читають і конструктор, і Worker.
// Тут лише дані (без DOM), тому Worker може імпортувати його напряму.
// Поле, якого тут немає, сервер не прийме.

export const LANGS = ['uk', 'ru', 'en'];
export const EFFECTS = ['hearts', 'confetti', 'snow', 'petals', 'none'];
export const MAX_MOMENTS = 12;

const text = (name, max, extra = {}) => ({ name, type: 'text', max, ...extra });
const multiline = (name, max, extra = {}) => ({ name, type: 'multiline', max, ...extra });
const choice = (name, values, extra = {}) => ({ name, type: 'enum', values, default: values[0], ...extra });

const people = [text('to', 40, { required: true }), text('from', 40)];

const look = (themes, effect) => [
  choice('lang', LANGS),
  choice('theme', themes),
  choice('effect', EFFECTS, { default: effect }),
];

export const TEMPLATES = {
  months: {
    fields: [
      ...people,
      { name: 'count', type: 'int', min: 1, max: 999, default: 7 },
      choice('unit', ['months', 'years', 'days']),
      { name: 'moments', type: 'list', maxItems: MAX_MOMENTS, max: 80 },
      multiline('message', 500, { required: true }),
      ...look(['night', 'sunset', 'dawn'], 'hearts'),
    ],
  },
  birthday: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      { name: 'age', type: 'int', min: 0, max: 120, default: 0 },
      multiline('message', 500, { required: true }),
      ...look(['lemon', 'berry', 'sky'], 'confetti'),
    ],
  },
  love: {
    fields: [
      ...people,
      text('title', 80, { required: true }),
      text('yes', 20, { required: true }),
      text('no', 20, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['rose', 'cherry', 'lavender'], 'hearts'),
    ],
  },
  newyear: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['frost', 'pine', 'mulled'], 'snow'),
    ],
  },
  thanks: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['meadow', 'poppy', 'cornflower'], 'petals'),
    ],
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES);

export const getTemplate = (id) =>
  typeof id === 'string' && Object.hasOwn(TEMPLATES, id) ? TEMPLATES[id] : null;

export const heartsFor = (count) => Math.max(1, Math.min(MAX_MOMENTS, count));
