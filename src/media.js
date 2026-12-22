// Своя картинка, GIF чи коротке відео: один обʼєкт, з яким уміють працювати листівка, полиця й QR-код.
import { cleanImage } from './image.js';

const WAIT = 8000;

/** Перший кадр окремою картинкою: для пазла, збереженої листівки й тих, хто вимкнув анімацію. */
export async function firstFrame(url, video) {
  const source = video ? await openVideo(url) : Object.assign(new Image(), { src: url });
  if (!video) await source.decode();
  const [w, h] = [source.videoWidth || source.naturalWidth, source.videoHeight || source.naturalHeight];
  if (!w || !h) throw new Error('bad_image');
  const k = Math.min(1, 900 / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, video ? 'image/jpeg' : 'image/png', 0.86));
  if (!blob) throw new Error('bad_image');
  return blob;
}

function openVideo(url) {
  return new Promise((resolve, reject) => {
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' });
    const timer = setTimeout(() => reject(new Error('bad_image')), WAIT);
    const done = (fn, value) => { clearTimeout(timer); fn(value); };
    video.onloadeddata = () => { video.currentTime = 0.01; }; // Safari малює кадр лише після перемотування
    video.onseeked = () => done(resolve, video);
    video.onerror = () => done(reject, new Error('bad_image'));
    video.src = url;
    video.load();
  });
}

/** Те, що прийшло із сервера: url для показу, poster із першим кадром і чи це відео. */
export async function openMedia(blob) {
  const clean = cleanImage(new Uint8Array(await blob.arrayBuffer()));
  if (!clean) throw new Error('bad_image');
  const video = clean.type === 'video/mp4';
  const url = URL.createObjectURL(new Blob([clean.bytes], { type: clean.type }));
  if (!clean.moving) return { url, poster: url, video, moving: false };
  const poster = await firstFrame(url, video).then((frame) => URL.createObjectURL(frame), () => null);
  return { url, poster, video, moving: true };
}
