// Частинки на canvas: фонова анімація і «вибух» у момент фіналу.
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Обʼємні смайлики: файли з assets/emoji */
export const SPRITES = {
  hearts: ['red_heart', 'red_heart', 'sparkling_heart'],
  kisses: ['kiss_mark', 'red_heart'],
  stars: ['star', 'glowing_star'],
  gems: ['gem_stone'],
  sakura: ['cherry_blossom'],
  flowers: ['tulip', 'rose', 'blossom', 'sunflower'],
  butterflies: ['butterfly'],
  balloons: ['balloon'],
  sweets: ['cupcake', 'wrapped_gift'],
  snow: ['snowflake'],
};
const RISING = ['hearts', 'balloons', 'butterflies'];
const UPRIGHT = ['hearts', 'balloons', 'sweets', 'flowers', 'butterflies', 'kisses'];

const cache = new Map();
export const spriteUrl = (name) => new URL(`../assets/emoji/${name}.webp`, import.meta.url).href;
function sprite(name) {
  if (!cache.has(name)) cache.set(name, Object.assign(new Image(), { src: spriteUrl(name) }));
  return cache.get(name);
}

const FLAT = {
  confetti(c, s) { c.fillRect(-s * 0.5, -s, s, s * 2); },
  snow(c, s) { c.beginPath(); c.arc(0, 0, s * 0.6, 0, TAU); c.fill(); },
  petals(c, s) { c.beginPath(); c.ellipse(0, 0, s * 0.55, s, 0, 0, TAU); c.fill(); },
};
const COLORS = { confetti: ['--accent', '--accent2', '--paper', '--flame'], snow: ['--snow'], petals: ['--accent', '--accent2', '--paper'] };

const CALM = 16; // стільки частинок лишається після зливи
const AMOUNT = { drift: 18, shower: 60, fountain: 0, swirl: 24 };

export class Effects {
  /** ambient: false залишає полотно порожнім до фіналу */
  constructor(canvas, kind, { ambient = true, motion = 'drift' } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.kind = reducedMotion.matches ? 'none' : kind;
    this.motion = motion;
    this.parts = [];
    this.frame = 0;
    this.clock = 0;
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    this.resize();
    if (this.kind === 'none') return;
    const style = getComputedStyle(canvas);
    this.colors = (COLORS[this.kind] ?? []).map((name) => style.getPropertyValue(name).trim() || '#fff');
    if (ambient) this.fillAmbient();
    this.start();
  }

  fillAmbient() {
    if (this.kind === 'none' || this.filled) return;
    this.filled = true;
    const amount = this.kind === 'snow' && this.motion === 'drift' ? 46 : AMOUNT[this.motion];
    for (let i = 0; i < amount; i++) this.parts.push(this.make(true));
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  look() {
    // Сніг змішаний: переважно прості сніжинки-крапки, зрідка обʼємні
    const flat = FLAT[this.kind] && !(this.kind === 'snow' && Math.random() < 0.3);
    const upright = UPRIGHT.includes(this.kind);
    return {
      image: flat ? null : sprite(pick(SPRITES[this.kind])),
      color: flat ? pick(this.colors) : null,
      size: flat ? (this.kind === 'snow' ? rand(2, 6) : rand(4, 9)) : rand(11, 21),
      alpha: flat ? rand(0.55, 0.95) : 1,
      spin: upright ? 0 : rand(-1.4, 1.4),
      angle: upright ? rand(-0.35, 0.35) : rand(0, TAU),
      sway: rand(6, 20),
      phase: rand(0, TAU),
    };
  }

  make(anywhere) {
    const base = this.look();
    if (this.motion === 'swirl') {
      return { ...base, orbit: rand(0, TAU), radius: rand(0.18, 0.62), speed: rand(0.25, 0.6), x: 0, y: 0, vx: 0, vy: 0 };
    }
    if (this.motion === 'shower') {
      return { ...base, x: rand(0, this.w), y: anywhere ? rand(-this.h * 1.3, 0) : -40, vx: rand(-14, 14), vy: rand(130, 260), falls: true };
    }
    const rises = RISING.includes(this.kind);
    return {
      ...base, x: rand(0, this.w), y: anywhere ? rand(0, this.h) : rises ? this.h + 30 : -30,
      vx: rand(-8, 8), vy: rises ? rand(-38, -16) : rand(20, 52),
    };
  }

  /** x, y у частках від розміру полотна */
  burst(x = 0.5, y = 0.45, amount = 44) {
    if (this.kind === 'none') return;
    for (let i = 0; i < amount; i++) {
      const angle = rand(0, TAU);
      const speed = rand(80, 440);
      this.parts.push({
        ...this.look(), x: x * this.w, y: y * this.h,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 140, sway: 0, spin: rand(-5, 5), alpha: 1, life: rand(1.1, 2.3),
      });
    }
    if (this.motion === 'shower') for (let i = 0; i < 44; i++) this.parts.push(this.make(true));
  }

  fountain() {
    for (let i = 0; i < 9; i++) {
      this.parts.push({
        ...this.look(), x: this.w * rand(0.42, 0.58), y: this.h + 20,
        vx: rand(-0.34, 0.34) * this.w, vy: -Math.sqrt(2 * 420 * this.h * rand(0.45, 0.85)), sway: 0, spin: rand(-2, 2), life: 4,
      });
    }
  }

  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.step(dt);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  step(dt) {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    if (this.motion === 'fountain' && this.filled) {
      this.clock -= dt;
      if (this.clock <= 0) { this.fountain(); this.clock = 1.5; }
    }

    let steady = this.parts.filter((p) => p.life === undefined).length;
    this.parts = this.parts.filter((p) => {
      if (p.life !== undefined) return p.life > 0 && p.y < this.h + 60;
      if (p.falls && p.y > this.h + 40 && steady > CALM) { steady -= 1; return false; }
      return true;
    });

    this.parts.forEach((p, i) => {
      if (p.life !== undefined) {
        p.life -= dt;
        p.vy += 420 * dt;
        if (this.motion !== 'fountain') p.vx *= 1 - 1.4 * dt;
        p.alpha = Math.max(0, Math.min(1, p.life * 1.6));
      } else if (p.orbit !== undefined) {
        p.orbit += p.speed * dt;
        const pulse = p.radius * (1 + 0.16 * Math.sin(p.phase));
        p.x = this.w / 2 + Math.cos(p.orbit) * pulse * this.w * 0.86;
        p.y = this.h / 2 + Math.sin(p.orbit) * pulse * this.h * 0.8;
      } else if (p.vy > 0 ? p.y > this.h + 40 : p.y < -40) {
        p = this.parts[i] = this.make(false);
      }
      p.phase += dt * 1.4;
      p.x += (p.vx + Math.sin(p.phase) * p.sway) * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      this.draw(p);
    });
  }

  draw(p) {
    const c = this.ctx;
    if (p.image && !(p.image.complete && p.image.naturalWidth)) return;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.globalAlpha = p.alpha;
    if (p.image) {
      // Метелики складають крила
      if (this.kind === 'butterflies') c.scale(0.35 + 0.65 * Math.abs(Math.cos(p.phase * 5)), 1);
      c.drawImage(p.image, -p.size, -p.size, p.size * 2, p.size * 2);
    } else {
      c.fillStyle = p.color;
      FLAT[this.kind](c, p.size);
    }
    c.restore();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizer.disconnect();
  }
}
