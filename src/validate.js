// Спільна перевірка листівки. У браузері потрібна для підказок біля полів,
// у Worker вона є остаточною: клієнту сервер не довіряє.
import { getTemplate } from '../assets/templates.js';

// Керівні символи, а також невидимі та bidi-символи, якими підробляють текст.
// U+200D (ZWJ) лишаємо: на ньому тримаються складені емодзі.
const UNSAFE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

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
  return { value };
}

/** Значення, яке прибрали з вибору, у старій листівці заступає нове. */
const current = (field, id) => (field.replaced && Object.hasOwn(field.replaced, id) ? field.replaced[id] : id);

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

  const errors = [];
  const known = new Set(template.fields.map((f) => f.name));
  for (const key of Object.keys(input.payload)) {
    if (!known.has(key)) errors.push({ field: key.slice(0, 40), code: 'unknown' });
  }

  const payload = {};
  for (const field of template.fields) {
    const result = checkField(field, input.payload[field.name]);
    if (result.code) errors.push({ field: field.name, code: result.code });
    else payload[field.name] = result.value;
  }

  return errors.length
    ? { ok: false, errors: errors.slice(0, 20) }
    : { ok: true, value: { templateId: input.templateId, payload } };
}
