// Готові сторінки (приводи, приватність): російська версія відкривається лише там, де російська дозволена.
import { region } from './region.js';

const root = document.documentElement;
const { lang, ru } = await region();
if (ru) root.classList.add('has-ru', 'is-ready');
else if (root.lang === 'ru') location.replace(document.querySelector(`.langs a[lang="${lang ?? 'uk'}"]`).href);
