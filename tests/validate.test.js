import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCard, cleanText } from '../src/validate.js';
import { TEMPLATES } from '../assets/templates.js';

const love = (over = {}) => ({
  templateId: 'love',
  payload: { to: 'Оля', title: 'Підеш зі мною?', yes: 'Так', no: 'Ні', message: 'О 19:00', ...over },
});
const codes = (result) => result.errors.map((e) => `${e.field}:${e.code}`);

test('коректна листівка проходить і отримує значення за замовчуванням', () => {
  const r = validateCard(love());
  assert.equal(r.ok, true);
  assert.equal(r.value.payload.lang, 'uk');
  assert.equal(r.value.payload.theme, 'rose');
  assert.equal(r.value.payload.from, '');
});

test('templateId лише з whitelist, включно з іменами з прототипу', () => {
  for (const templateId of ['nope', '__proto__', 'constructor', 'toString', null, 5, ['love']]) {
    assert.deepEqual(codes(validateCard({ templateId, payload: {} })), ['templateId:not_allowed']);
  }
});

test('невідомі поля відхиляються', () => {
  assert.deepEqual(codes(validateCard(love({ html: '<b>' }))), ['html:unknown']);
});

test('довжина рахується в символах, а не в UTF-16', () => {
  assert.equal(validateCard(love({ to: '💜'.repeat(40) })).ok, true);
  assert.deepEqual(codes(validateCard(love({ to: 'я'.repeat(41) }))), ['to:too_long']);
});

test('порожні обовʼязкові поля, чужі теми та неправильні типи', () => {
  assert.deepEqual(codes(validateCard(love({ to: ' \n ' }))), ['to:required']);
  assert.deepEqual(codes(validateCard(love({ theme: 'night' }))), ['theme:not_allowed']);
  assert.deepEqual(codes(validateCard(love({ message: { a: 1 } }))), ['message:type']);
});

test('число місяців і список моментів мають межі', () => {
  const months = (over) => validateCard({ templateId: 'months', payload: { to: 'Оля', message: 'Люблю', ...over } });
  assert.equal(months({}).value.payload.count, 7);
  assert.deepEqual(codes(months({ count: 0 })), ['count:range']);
  assert.deepEqual(codes(months({ count: '7' })), ['count:type']);
  assert.deepEqual(codes(months({ moments: Array(13).fill('a') })), ['moments:too_many']);
  assert.deepEqual(codes(months({ moments: ['a'.repeat(81)] })), ['moments:too_long']);
});

test('невидимі та керівні символи прибираються, ZWJ-емодзі лишаються', () => {
  assert.equal(cleanText('a\u202Eb\u0000c\u200B'), 'abc');
  assert.equal(cleanText('👩‍❤️‍👨'), '👩‍❤️‍👨');
  assert.equal(cleanText('a\n\n\n\nb', true), 'a\n\nb');
});

test('кожен шаблон має мову, тему й ефект', () => {
  for (const { fields } of Object.values(TEMPLATES)) {
    const names = fields.map((f) => f.name);
    for (const name of ['to', 'from', 'message', 'lang', 'theme', 'effect']) assert.ok(names.includes(name));
  }
});
