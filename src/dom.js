/** el('p', { class: 'x', text: userText }) : рядки завжди йдуть у textContent, ніколи в HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

/** Лише для статичних SVG з assets/art.js. Користувацький текст сюди не передавати. */
export function svg(trustedMarkup) {
  const holder = document.createElement('template');
  holder.innerHTML = trustedMarkup.trim();
  return holder.content.firstElementChild;
}
