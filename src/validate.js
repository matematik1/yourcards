// Спільна перевірка листівки. У браузері потрібна для підказок біля полів,
// у Worker вона є остаточною: клієнту сервер не довіряє.
import { getTemplate } from '../assets/templates.js';

// Керівні символи, а також невидимі та bidi-символи, якими підробляють текст.
// U+200D (ZWJ) лишаємо: на ньому тримаються складені емодзі.
const UNSAFE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** За що можна поскаржитися на листівку. */
export const REPORT_REASONS = ['abuse', 'photo', 'adult', 'fraud', 'other'];

export const lengthOf = (value) => [...value].length;

export function cleanText(value, multiline = false) {
  let out = value.normalize('NFC').replace(/\r\n?/g, '\n').replace(UNSAFE, '');
  out = multiline ? out.replace(/\n{3,}/g, '\n\n') : out.replace(/[\n\t]+/g, ' ');
  return out.trim();
}

function checkText(field, raw) {
  if (typeof raw !== 'string') return { code: 'type' };
  const value = cleanText(raw, field.type === 'multiline');
  if (field.required && !value) return { code: 'required' };
  if (lengthOf(value) > field.max) return { code: 'too_long' };
  if (field.letters && value && !/^[\p{L}\p{N}]{2,}$/u.test(value)) return { code: 'letters' };
  return { value };
}

/** Значення, яке прибрали з вибору, у старій листівці заступає нове. */
const current = (field, id) => (field.replaced && Object.hasOwn(field.replaced, id) ? field.replaced[id] : id);

/** Загадка: запитання, від 2 до 4 відповідей, номер правильної та необовʼязкова підказка. */
function checkRiddle(field, raw) {
  if (!isPlainObject(raw) || Object.keys(raw).some((key) => !['q', 'answers', 'right', 'hint'].includes(key))) return { code: 'type' };
  const [least, most] = field.answers;
  if (!Array.isArray(raw.answers) || raw.answers.length < least || raw.answers.length > most) return { code: 'type' };
  if (!Number.isInteger(raw.right) || raw.right < 0 || raw.right >= raw.answers.length) return { code: 'type' };
  const parts = [
    checkText({ type: 'text', max: field.maxQuestion, required: true }, raw.q),
    checkText({ type: 'text', max: field.maxHint }, raw.hint ?? ''),
    ...raw.answers.map((answer) => checkText({ type: 'text', max: field.maxAnswer, required: true }, answer)),
  ];
  const bad = parts.find((part) => part.code);
  if (bad) return { code: bad.code === 'required' ? 'riddle' : bad.code };
  const [q, hint, ...answers] = parts.map((part) => part.value);
  if (new Set(answers.map((answer) => answer.toLowerCase())).size < answers.length) return { code: 'same_answers' };
  return { value: { q, answers, right: raw.right, hint } };
}

function checkField(field, raw) {
  switch (field.type) {
    case 'text':
    case 'multiline':
      return checkText(field, raw ?? '');
    case 'int': {
      const value = raw ?? field.default;
      if (!Number.isInteger(value)) return { code: 'type' };
      if (value < field.min || value > field.max) return { code: 'range' };
      return { value };
    }
    case 'enum': {
      const value = current(field, raw ?? field.default);
      return field.values.includes(value) ? { value } : { code: 'not_allowed' };
    }
    case 'flowers': {
      const list = raw ?? field.default;
      if (!Array.isArray(list)) return { code: 'type' };
      const value = list.slice(0, field.maxItems + 1).map((id) => current(field, id));
      if (!value.length) return { code: 'required' };
      if (value.length > field.maxItems) return { code: 'too_many' };
      if (!value.every((id) => field.values.includes(id))) return { code: 'not_allowed' };
      return value.length % 2 ? { value } : { code: 'even' };
    }
    case 'set': {
      const list = raw ?? [];
      if (!Array.isArray(list) || new Set(list).size < list.length) return { code: 'type' };
      return list.every((id) => field.values.includes(id)) ? { value: field.values.filter((id) => list.includes(id)) } : { code: 'not_allowed' };
    }
    case 'riddles': {
      const list = raw ?? [];
      if (!Array.isArray(list)) return { code: 'type' };
      if (list.length > field.maxItems) return { code: 'too_many' };
      const value = [];
      for (const [at, item] of list.entries()) {
        const result = checkRiddle(field, item);
        if (result.code) return { ...result, at };
        value.push(result.value);
      }
      return { value };
    }
    case 'list': {
      const list = raw ?? [];
      if (!Array.isArray(list)) return { code: 'type' };
      if (list.length > field.maxItems) return { code: 'too_many' };
      const value = [];
      for (const item of list) {
        const result = checkText({ type: 'text', max: field.max }, item);
        if (result.code) return result;
        value.push(result.value);
      }
      return { value };
    }
    default:
      return { code: 'type' };
  }
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** @returns {{ok: true, value: {templateId: string, payload: object}} | {ok: false, errors: {field: string, code: string}[]}} */
export function validateCard(input) {
  if (!isPlainObject(input)) return { ok: false, errors: [{ field: 'body', code: 'type' }] };

  const template = getTemplate(input.templateId);
  if (!template) return { ok: false, errors: [{ field: 'templateId', code: 'not_allowed' }] };
  if (!isPlainObject(input.payload)) return { ok: false, errors: [{ field: 'payload', code: 'type' }] };

  const raw = { ...input.payload };
  // У листівок, створених раніше, була одна гра в полі game
  if (Object.hasOwn(raw, 'game')) {
    if (!raw.games && ['memory', 'catch'].includes(raw.game)) raw.games = [raw.game];
    if (['none', 'memory', 'catch'].includes(raw.game)) delete raw.game;
  }

  const errors = [];
  const known = new Set(template.fields.map((f) => f.name));
  for (const key of Object.keys(raw)) {
    if (!known.has(key)) errors.push({ field: key.slice(0, 40), code: 'unknown' });
  }

  const payload = {};
  for (const field of template.fields) {
    const result = checkField(field, raw[field.name]);
    if (result.code) errors.push({ field: field.name, code: result.code, ...(result.at !== undefined && { at: result.at }) });
    else payload[field.name] = result.value;
  }

  if (payload.games?.includes('riddles') && payload.riddles && !payload.riddles.length) errors.push({ field: 'riddles', code: 'riddle', at: 0 });
  // Загадки без гри не зберігаємо
  if (payload.games && !payload.games.includes('riddles')) payload.riddles = [];

  return errors.length
    ? { ok: false, errors: errors.slice(0, 20) }
    : { ok: true, value: { templateId: input.templateId, payload } };
}
