/**
 * Behind the whole page (z-index -1): radial speed lines that get denser,
 * faster and more colorful with intensity, plus full-screen color pulses on
 * the beat and on big hits. Drawn at half resolution, animated only while
 * there is something to show. It sits under the text, so it never hurts
 * readability.
 */

type Line = {
  angle: number;
  dist: number;
  speed: number;
  len: number;
  hue: number;
};

const COUNTS = [18, 48, 100, 170];

export class BackgroundFx {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private lines: Line[] = [];
  private level = 0;
  private live = false;
  private color = "#7fb069";
  private pulseColor = "#7fb069";
  private pulseAlpha = 0;
  private hueShift = 0;
  private running = false;
  private last = 0;
  private disabled: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.disabled = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.resize();
  }

  resize(): void {
    // half resolution: it's soft background motion, it doesn't need more
    this.canvas.width = Math.ceil(window.innerWidth / 2);
    this.canvas.height = Math.ceil(window.innerHeight / 2);
  }

  set(level: number, color: string, live: boolean): void {
    this.level = level;
    this.color = color;
    this.live = live && !this.disabled;
    if (this.live) this.ensureRunning();
  }

  /** flash the whole background with a color, fades on its own */
  pulse(color: string, alpha: number): void {
    if (this.disabled) return;
    this.pulseColor = color;
    this.pulseAlpha = Math.max(this.pulseAlpha, alpha);
    this.ensureRunning();
  }

  stop(): void {
    this.live = false;
  }

  private ensureRunning(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private spawn(): Line {
    return {
      angle: Math.random() * Math.PI * 2,
      dist: 20 + Math.random() * 120,
      speed: 0.6 + Math.random() * 0.8,
      len: 10 + Math.random() * 30,
      hue: Math.random() * 360,
    };
  }

  private frame = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // color pulse
    if (this.pulseAlpha > 0.005) {
      ctx.globalAlpha = this.pulseAlpha;
      ctx.fillStyle = this.pulseColor;
      ctx.fillRect(0, 0, w, h);
      this.pulseAlpha *= Math.pow(0.02, dt);
    } else {
      this.pulseAlpha = 0;
    }

    const target = this.live ? (COUNTS[this.level] ?? 0) : 0;
    while (this.lines.length < target) this.lines.push(this.spawn());
    if (this.lines.length > target) this.lines.length = target;

    if (target === 0 && this.pulseAlpha === 0) {
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      this.running = false;
      return;
    }

    const cx = w / 2;
    const cy = h * 0.42;
    const maxDist = Math.hypot(w, h) * 0.6;
    const speedScale = 120 + this.level * 190;
    // from level 2 the lines cycle through colors
    const rainbow = this.level >= 2;
    this.hueShift = (this.hueShift + dt * 90) % 360;
    ctx.lineCap = "round";

    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i] as Line;
      l.dist += l.speed * speedScale * dt * (1 + l.dist / 200);
      if (l.dist > maxDist) {
        this.lines[i] = this.spawn();
        continue;
      }
      const len = l.len * (1 + l.dist / 120) * (0.6 + this.level * 0.35);
      const cos = Math.cos(l.angle);
      const sin = Math.sin(l.angle);
      ctx.strokeStyle = rainbow
        ? `hsl(${(l.hue + this.hueShift) % 360}, 55%, 62%)`
        : this.color;
      ctx.globalAlpha = Math.min(
        0.25 + this.level * 0.08,
        (l.dist / maxDist) * (0.5 + this.level * 0.15),
      );
      ctx.lineWidth = 1 + (l.dist / maxDist) * (2 + this.level);
      ctx.beginPath();
      ctx.moveTo(cx + cos * l.dist, cy + sin * l.dist);
      ctx.lineTo(cx + cos * (l.dist + len), cy + sin * (l.dist + len));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(this.frame);
  };
}
