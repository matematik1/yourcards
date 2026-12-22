// Єдине джерело правди про шаблони: цей файл читають і конструктор, і Worker.
// Тут лише дані (без DOM), тому Worker може імпортувати його напряму.
// Поле, якого тут немає, сервер не прийме.

export const LANGS = ['uk', 'ru', 'en'];
export const EFFECTS = [
  'hearts', 'kisses', 'stars', 'gems', 'sakura', 'flowers', 'butterflies', 'balloons', 'sweets', 'confetti', 'snow', 'petals', 'none',
];
export const MOTIONS = ['drift', 'shower', 'fountain', 'swirl', 'orbit', 'warp', 'fireworks'];
/** Як зʼявляється текст: по літерах, по словах, від руки, із сяйвом або одразу. */
export const TYPINGS = ['letters', 'words', 'pen', 'glow', 'none'];
export const TYPING_SPEEDS = ['normal', 'slow', 'fast'];
/** Міні-ігри перед листівкою. Автор вибирає одну чи кілька, отримувач проходить їх по черзі. */
export const GAMES = ['riddles', 'word', 'puzzle', 'memory', 'catch'];
export const MAX_RIDDLES = 5;
export const RIDDLE_ANSWERS = [2, 4];
export const HEROES = [
  'none', 'photo', 'sticker',
  'kitten', 'pinkcat', 'glasses', 'taiga',
  'miku', 'rin', 'len', 'luka', 'kaito', 'meiko', 'saffron', 'coriander', 'magmah', 'kiki',
  'pepper', 'wikitan', 'commonstan', 'chibi', 'eileen', 'godette', 'konqi', 'katie',
  'teddy', 'rabbit', 'cat', 'dog', 'panda', 'penguin', 'fox', 'unicorn', 'chick', 'koala', 'hamster', 'frog', 'octopus', 'hedgehog', 'otter', 'ghost',
  'ninja', 'dragon', 'dino', 'alien', 'robot', 'astronaut', 'prince', 'princess', 'flamingo', 'whale',
];
/** Герої, яких більше немає: у старих листівках їх заступають нові. */
export const REPLACED_HEROES = {
  carrot: 'pepper', lumi: 'kiki', renderchan: 'luka', newsboy: 'len', catgirl: 'rin', moongirl: 'rin', witch: 'magmah',
  elf: 'luka', angel: 'rin', hunter: 'kaito', samurai: 'len', pirate: 'magmah', critter: 'kiki',
};
/** Живі стікери: поруч із заставкою .webp лежить відео .mp4 без звуку. */
export const LIVE_HEROES = ['kitten', 'pinkcat', 'glasses', 'taiga'];
/** Своя картинка: фото в рамці або вирізаний персонаж без тла. Файл іде окремо від payload. */
export const CUSTOM_HEROES = ['photo', 'sticker'];
export const MAX_MOMENTS = 12;

export const FLOWERS = ['tulip', 'blush', 'rose', 'peony', 'sunflower', 'chamomile', 'cornflower', 'poppy', 'daylily', 'gerbera', 'aster'];
export const REPLACED_FLOWERS = { mimosa: 'daylily', goldenrod: 'daylily' };
export const VASES = ['classic', 'jug', 'basket', 'box', 'kraft', 'tissue'];
export const REPLACED_VASES = { glass: 'box' };
export const GREENS = ['lush', 'leaves', 'none'];
export const MAX_FLOWERS = 11;
/** Готові букети. Кількість завжди непарна: парну не дарують, і перевірка її не пропустить. */
export const BOUQUETS = {
  spring: ['daylily', 'tulip', 'chamomile', 'blush', 'tulip'],
  roses: ['rose', 'rose', 'rose', 'rose', 'rose', 'rose', 'rose'],
  tulips: ['tulip', 'blush', 'tulip', 'blush', 'tulip', 'blush', 'tulip'],
  sunny: ['daylily', 'sunflower', 'chamomile', 'sunflower', 'daylily', 'chamomile', 'chamomile'],
  field: ['poppy', 'cornflower', 'chamomile', 'poppy', 'cornflower', 'chamomile', 'poppy', 'cornflower', 'chamomile'],
  tender: ['aster', 'blush', 'gerbera', 'peony', 'aster', 'chamomile', 'peony'],
};

const text = (name, max, extra = {}) => ({ name, type: 'text', max, ...extra });
const multiline = (name, max, extra = {}) => ({ name, type: 'multiline', max, ...extra });
const choice = (name, values, extra = {}) => ({ name, type: 'enum', values, default: values[0], ...extra });

/** Де є свій звір, персонаж або заступає його (scene), або стоїть поруч і говорить (beside). */
const heroPlace = choice('heroPlace', ['scene', 'beside']);

const people = [text('to', 40, { required: true }), text('from', 40)];

/** effects: найдоречніші для шаблону, вони стоять у списку першими; перша є типовою */
const look = (themes, effects) => [
  // Перший екран: без тексту cover його немає
  text('cover', 100), text('coverYes', 20), text('coverNo', 20),
  choice('lang', LANGS),
  choice('theme', themes),
  choice('hero', HEROES, { replaced: REPLACED_HEROES }),
  choice('effect', [...effects, ...EFFECTS.filter((e) => !effects.includes(e))]),
  choice('motion', MOTIONS),
  choice('typing', TYPINGS),
  choice('typingSpeed', TYPING_SPEEDS),
  { name: 'games', type: 'set', values: GAMES },
  text('word', 12, { letters: true }),
  { name: 'riddles', type: 'riddles', maxItems: MAX_RIDDLES, answers: RIDDLE_ANSWERS, maxQuestion: 200, maxAnswer: 60, maxHint: 120 },
];

export const TEMPLATES = {
  months: {
    fields: [
      ...people,
      { name: 'count', type: 'int', min: 1, max: 999, default: 7 },
      choice('unit', ['months', 'years', 'days']),
      { name: 'moments', type: 'list', maxItems: MAX_MOMENTS, max: 80 },
      multiline('message', 500, { required: true }),
      heroPlace,
      ...look(['night', 'sunset', 'dawn'], ['hearts', 'kisses', 'stars', 'butterflies']),
    ],
  },
  birthday: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      { name: 'age', type: 'int', min: 0, max: 120, default: 0 },
      multiline('message', 500, { required: true }),
      ...look(['lemon', 'berry', 'sky'], ['confetti', 'balloons', 'sweets', 'stars']),
    ],
  },
  love: {
    fields: [
      ...people,
      text('title', 80, { required: true }),
      text('yes', 20, { required: true }),
      text('no', 20, { required: true }),
      multiline('message', 500, { required: true }),
      heroPlace,
      ...look(['rose', 'cherry', 'lavender'], ['hearts', 'kisses', 'sakura', 'gems']),
    ],
  },
  newyear: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['frost', 'pine', 'mulled'], ['snow', 'stars', 'gems', 'sweets']),
    ],
  },
  thanks: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['meadow', 'poppy', 'cornflower'], ['petals', 'flowers', 'butterflies', 'stars']),
    ],
  },
  flowers: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      choice('vase', VASES, { replaced: REPLACED_VASES }),
      choice('greens', GREENS),
      { name: 'bouquet', type: 'flowers', values: FLOWERS, replaced: REPLACED_FLOWERS, maxItems: MAX_FLOWERS, default: BOUQUETS.spring },
      ...look(['peach', 'fern', 'iris'], ['sakura', 'flowers', 'butterflies', 'petals']),
    ],
  },
  sorry: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      heroPlace,
      ...look(['rain', 'dusk', 'moss'], ['hearts', 'butterflies', 'sakura', 'stars']),
    ],
  },
  miss: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['blaze', 'surf', 'mist'], ['hearts', 'stars', 'petals', 'kisses']),
    ],
  },
  getwell: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['hearth', 'morning', 'veranda'], ['hearts', 'flowers', 'butterflies', 'petals']),
    ],
  },
  success: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['stage', 'gala', 'summit'], ['confetti', 'stars', 'gems', 'balloons']),
    ],
  },
  wedding: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['garden', 'lanterns', 'lake'], ['petals', 'hearts', 'confetti', 'flowers']),
    ],
  },
  easter: {
    fields: [
      ...people,
      text('title', 60, { required: true }),
      multiline('message', 500, { required: true }),
      ...look(['church', 'lawn', 'daybreak'], ['flowers', 'petals', 'butterflies', 'confetti']),
    ],
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES);

export const getTemplate = (id) =>
  typeof id === 'string' && Object.hasOwn(TEMPLATES, id) ? TEMPLATES[id] : null;

export const heartsFor = (count) => Math.max(1, Math.min(MAX_MOMENTS, count));
