// Частинки на canvas: фонова анімація і «вибух» у момент фіналу.
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const DRAW = {
  hearts(c, s) {
    c.beginPath();
    c.moveTo(0, -s * 0.3);
    c.bezierCurveTo(-s * 0.2, -s, -s, -s * 0.8, -s, -s * 0.1);
    c.bezierCurveTo(-s, s * 0.45, -s * 0.3, s * 0.7, 0, s);
    c.bezierCurveTo(s * 0.3, s * 0.7, s, s * 0.45, s, -s * 0.1);
    c.bezierCurveTo(s, -s * 0.8, s * 0.2, -s, 0, -s * 0.3);
    c.fill();
  },
  confetti(c, s) { c.fillRect(-s * 0.5, -s, s, s * 2); },
  snow(c, s) { c.beginPath(); c.arc(0, 0, s * 0.6, 0, TAU); c.fill(); },
  petals(c, s) { c.beginPath(); c.ellipse(0, 0, s * 0.55, s, 0, 0, TAU); c.fill(); },
};

const COLORS = {
  hearts: ['--accent', '--accent2'],
  confetti: ['--accent', '--accent2', '--paper', '--flame'],
  snow: ['--snow'],
  petals: ['--accent', '--accent2', '--paper'],
};

export class Effects {
  constructor(canvas, kind) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.kind = reducedMotion.matches ? 'none' : kind;
    this.parts = [];
    this.frame = 0;
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    this.resize();
    if (this.kind === 'none') return;
    const style = getComputedStyle(canvas);
    this.colors = COLORS[this.kind].map((name) => style.getPropertyValue(name).trim() || '#fff');
    const amount = this.kind === 'snow' ? 46 : 16;
    for (let i = 0; i < amount; i++) this.parts.push(this.ambient(true));
    this.start();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  ambient(anywhere) {
    const rises = this.kind === 'hearts';
    return {
      x: rand(0, this.w), y: anywhere ? rand(0, this.h) : rises ? this.h + 20 : -20,
      vx: rand(-8, 8), vy: rises ? rand(-34, -14) : rand(18, 48),
      size: this.kind === 'snow' ? rand(2, 6) : rand(4, 9),
      spin: this.kind === 'hearts' ? 0 : rand(-1.6, 1.6), angle: this.kind === 'hearts' ? rand(-0.3, 0.3) : rand(0, TAU),
      sway: rand(6, 18), phase: rand(0, TAU), alpha: rand(0.45, 0.9), color: this.colors[Math.floor(rand(0, this.colors.length))],
    };
  }

  /** x, y у частках від розміру листівки */
  burst(x = 0.5, y = 0.45, amount = 60) {
    if (this.kind === 'none') return;
    for (let i = 0; i < amount; i++) {
      const angle = rand(0, TAU);
      const speed = rand(80, 420);
      this.parts.push({
        ...this.ambient(true), x: x * this.w, y: y * this.h,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 120,
        size: rand(5, 11), sway: 0, spin: rand(-7, 7), alpha: 1, life: rand(1, 2.1),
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
    this.parts = this.parts.filter((p) => p.life === undefined || p.life > 0);
    this.parts.forEach((p, i) => {
      if (p.life !== undefined) {
        p.life -= dt;
        p.vy += 420 * dt;
        p.vx *= 1 - 1.4 * dt;
        p.alpha = Math.max(0, Math.min(1, p.life * 1.6));
      } else if (p.y < -30 || p.y > this.h + 30) {
        this.parts[i] = p = this.ambient(false);
      }
      p.phase += dt * 1.4;
      p.x += (p.vx + Math.sin(p.phase) * p.sway) * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      c.globalAlpha = p.alpha;
      c.fillStyle = p.color;
      DRAW[this.kind](c, p.size);
      c.restore();
    });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizer.disconnect();
  }
}
