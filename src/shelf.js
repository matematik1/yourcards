// «Мої персонажі»: підготовлені картинки лежать лише в браузері автора (IndexedDB).
// На сервер іде тільки та, яку вибрали для листівки.
const MAX = 8;

const wait = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

let opening;
async function shelf(mode) {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('yourcards', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('heroes', { keyPath: 'id', autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return (await opening).transaction('heroes', mode).objectStore('heroes');
}

const withUrl = (item) => ({ ...item, url: URL.createObjectURL(item.blob) });

/** Приватний режим може не мати IndexedDB: тоді полиця просто порожня. */
export async function loadShelf() {
  try {
    return (await wait((await shelf('readonly')).getAll())).reverse().map(withUrl);
  } catch {
    return [];
  }
}

/** Зберігає картинку (або оновлює, якщо id уже є) і повертає її з id. */
export async function putOnShelf({ blob, kind, id }) {
  try {
    return await wait((await shelf('readwrite')).put(id === undefined ? { blob, kind } : { blob, kind, id }));
  } catch {
    return id;
  }
}

export async function takeOffShelf(id) {
  if (id === undefined) return;
  try { await wait((await shelf('readwrite')).delete(id)); } catch { /* і так не збереглося */ }
}

export const SHELF_MAX = MAX;
