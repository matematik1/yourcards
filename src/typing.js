// Текст листівки пишеться на очах. Місце під увесь текст зайняте одразу, тож рядки не стрибають.
import { el } from './dom.js';

const PACE = { slow: 1.7, normal: 1, fast: 0.5 };
const STEP = { letters: 45, words: 150, pen: 55, glow: 40 }; // мс на літеру чи слово
const LONGEST = 9000; // довгий лист пишеться швидше, щоб не чекати пів хвилини
const TICK = 30;
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Частини тексту разом дають той самий текст: емодзі та складені літери не розриваються. */
export function splitText(text, typing) {
  return typing === 'words' ? text.match(/\s*\S+|\s+$/gu) ?? [] : [...letters.segment(text)].map((x) => x.segment);
}

export const stepFor = (count, typing, speed) => Math.min(STEP[typing], LONGEST / Math.max(1, count)) * PACE[speed];

/**
 * @param {HTMLElement} root листівка: дотик до неї одразу показує весь текст
 * @returns {{write: (nodes: HTMLElement[], delay?: number) => void, finish: () => void, destroy: () => void}}
 */
export function makeWriter(root, typing, speed) {
  const running = new Set();

  /** Пише вузли по черзі. Читач екрана отримує весь текст одразу. */
  const write = (nodes, delay = 0) => {
    const jobs = nodes.filter((node) => node?.textContent).map((node) => {
      const text = node.textContent;
      const parts = splitText(text, typing).map((part) => el('span', { class: 'ink', text: part }));
      const shown = el('span', { 'aria-hidden': 'true' }, ...parts);
      node.replaceChildren(el('span', { class: 'ink-reader', text }), shown);
      return { text, parts, shown };
    });
    const parts = jobs.flatMap((job) => job.parts);
    if (!parts.length) return;
    const step = stepFor(parts.length, typing, speed);
    const start = performance.now() + delay;
    let at = 0;
    const tick = () => {
      // Рахуємо від годинника: у неактивній вкладці таймер гальмує, а текст не відстає
      const due = Math.min(parts.length, Math.floor((performance.now() - start) / step) + 1);
      if (due > at) parts[at - 1]?.classList.remove('is-now');
      while (at < due) parts[at++].classList.add('is-on');
      if (at) parts[at - 1].classList.toggle('is-now', at < parts.length);
      if (at === parts.length) stop(true);
    };
    const timer = setInterval(tick, TICK);
    let settle;
    const stop = (soft) => {
      clearInterval(timer);
      clearTimeout(settle);
      const plain = () => { jobs.forEach(({ shown, text }) => { shown.textContent = text; }); running.delete(stop); };
      if (soft) settle = setTimeout(plain, 900); // остання літера ще проявляється
      else plain();
    };
    running.add(stop);
  };

  const finish = () => running.forEach((stop) => stop(false));
  root.addEventListener('pointerdown', finish, true);
  root.addEventListener('keydown', finish, true);
  return { write, finish, destroy: finish };
}
