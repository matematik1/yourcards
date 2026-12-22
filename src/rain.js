// Дощ для «Вибачення»: краплі летять на різній глибині, розбиваються об землю, калюжу й голову кота.
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const DROPS = 210;
const NEAR = 0.82; // ближчі краплі летять перед котом
const WIND = -0.16;

export class Rain {
  /**
   * @param {HTMLCanvasElement} back полотно за котом
   * @param {HTMLCanvasElement} front полотно перед котом
   * @param {() => {top: number, bottom: number, head: {x: number, y: number, rx: number, ry: number}|null}} scene де земля й голова, у пікселях полотна
   */
  constructor(back, front, scene) {
    this.layers = [back, front].map((canvas) => ({ canvas, c: canvas.getContext('2d') }));
    this.scene = scene;
    this.power = 1;
    this.drops = [];
    this.splashes = [];
    this.color = '#ffffff';
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(back);
    this.resize();
    for (let i = 0; i < DROPS; i++) this.drops.push(this.make(true));
    if (reducedMotion.matches) this.step(0);
    else this.start();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const { canvas } = this.layers[0];
    this.w = canvas.clientWidth;
    this.h = canvas.clientHeight;
    for (const layer of this.layers) {
      layer.canvas.width = Math.round(this.w * dpr);
      layer.canvas.height = Math.round(this.h * dpr);
      layer.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.color = getComputedStyle(canvas).getPropertyValue('--drop').trim() || '#ffffff'; // шість цифр: до них дописуємо прозорість
    this.place = this.scene();
    if (reducedMotion.matches && this.drops.length) this.step(0);
  }

  make(anywhere) {
    const z = Math.random() ** 0.8; // 0 далеко, 1 просто перед очима
    return {
      z, x: rand(-0.05, 1.25) * this.w, y: anywhere ? rand(-0.2, 1) * this.h : rand(-0.3, -0.05) * this.h,
      v: (0.75 + z * 1.15) * 760, long: 14 + z * 34, wide: 0.7 + z * 1.9, land: Math.random(),
    };
  }

  /** calm: 0 злива, 1 дощ ущух */
  calm(value) {
    this.power = 1 - value;
  }

  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.max(0, Math.min(0.04, (now - last) / 1000)); // перший кадр буває «раніше» за старт
      last = now;
      this.step(dt);
      this.frame = this.power > 0 || this.drops.length || this.splashes.length ? requestAnimationFrame(tick) : 0;
    };
    this.frame = requestAnimationFrame(tick);
  }

  step(dt) {
    const { top, bottom, head } = this.place;
    for (const { c } of this.layers) c.clearRect(0, 0, this.w, this.h);
    const want = Math.round(DROPS * this.power);
    while (this.drops.length < want) this.drops.push(this.make(false));

    this.drops = this.drops.filter((d) => {
      d.y += d.v * dt;
      d.x += d.v * WIND * dt;
      const ground = top + (bottom - top) * (d.z * 0.75 + d.land * 0.25);
      let hit = d.y >= ground;
      if (!hit && head && d.z > 0.4 && d.z < NEAR) {
        const k = (d.x - head.x) / head.rx;
        if (Math.abs(k) < 0.8 && d.y > head.y - head.ry * Math.sqrt(1 - k * k)) hit = 'head';
      }
      if (!hit) { this.line(d); return true; }
      this.splash(d, hit === 'head' ? d.y : ground, hit !== 'head');
      if (this.drops.length > want) return false;
      Object.assign(d, this.make(false));
      return true;
    });

    this.splashes = this.splashes.filter((s) => {
      s.age += dt;
      if (s.age > s.life) return false;
      const t = s.age / s.life;
      const { c } = this.layers[s.z >= NEAR ? 1 : 0];
      c.strokeStyle = c.fillStyle = this.color;
      c.globalAlpha = (1 - t) * (0.35 + s.z * 0.5);
      if (s.ring) { // коло на мокрій землі, сплющене перспективою
        c.lineWidth = 1 + s.z;
        c.beginPath();
        c.ellipse(s.x, s.y, (3 + s.z * 17) * t, (1 + s.z * 4.6) * t, 0, 0, TAU);
        c.stroke();
      }
      for (const [vx, vy] of s.bits) {
        const at = s.age;
        c.beginPath();
        c.arc(s.x + vx * at, s.y + vy * at + 420 * at * at, 0.7 + s.z * 1.3, 0, TAU);
        c.fill();
      }
      return true;
    });
    for (const { c } of this.layers) c.globalAlpha = 1;
  }

  line(d) {
    const { c } = this.layers[d.z >= NEAR ? 1 : 0];
    const tail = c.createLinearGradient(d.x, d.y, d.x - d.long * WIND, d.y - d.long);
    tail.addColorStop(0, this.color);
    tail.addColorStop(1, `${this.color}00`);
    c.globalAlpha = 0.25 + d.z * 0.55;
    c.strokeStyle = tail;
    c.lineWidth = d.wide;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(d.x, d.y);
    c.lineTo(d.x - d.long * WIND, d.y - d.long);
    c.stroke();
  }

  splash({ x, z }, y, ring) {
    if (this.splashes.length > 110) return;
    const bits = Array.from({ length: ring ? 3 : 4 }, () => [rand(-60, 60) * (0.5 + z), rand(-130, -60) * (0.5 + z * 0.7)]);
    this.splashes.push({ x, y, z, ring, bits, age: 0, life: ring ? 0.5 : 0.32 });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizer.disconnect();
  }
}
