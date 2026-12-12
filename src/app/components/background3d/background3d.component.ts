import {
  AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, effect,
} from '@angular/core';
import { DesignService, Scene } from '../../services/design.service';

interface P3 { x: number; y: number; z: number; c: number; s: number; }

/**
 * Lightweight 3D background rendered on a 2D canvas with a perspective projection.
 * No WebGL / three.js dependency, so it stays small and works everywhere.
 * Everything runs outside Angular's zone so animation frames never trigger change detection.
 */
@Component({
  selector: 'app-background3d',
  standalone: true,
  template: `<canvas #cv class="bg3d-canvas" aria-hidden="true"></canvas>`,
  styles: [`
    :host { position: fixed; inset: 0; z-index: -1; pointer-events: none; }
    .bg3d-canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 1.2s ease; }
    .bg3d-canvas.ready { opacity: 1; }
  `],
})
export class Background3dComponent implements AfterViewInit, OnDestroy {
  @ViewChild('cv', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private ctx!: CanvasRenderingContext2D;
  private w = 0; private h = 0; private dpr = 1;
  private raf = 0;
  private running = false;
  private scene: Scene = 'galaxy';
  private motion = true;

  private points: P3[] = [];
  private links: [number, number][] = [];
  private proj = new Float32Array(0); // x, y, scale, depth per point

  private colors: [string, string] = ['#3b82f6', '#06b6d4'];
  private alphaMul = 1;

  // smoothed input
  private mx = 0; private my = 0; private tmx = 0; private tmy = 0;
  private scroll = 0; private tScroll = 0;
  private t = 0; private last = 0;

  private cleanup: (() => void)[] = [];

  constructor(private zone: NgZone, private design: DesignService) {
    effect(() => {
      const s = this.design.state();
      const sceneChanged = s.scene !== this.scene;
      this.scene = s.scene;
      this.motion = s.motion;
      if (!this.ctx) return;
      if (sceneChanged) this.build();
      this.syncLoop();
    });
  }

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.canvasRef.nativeElement.getContext('2d', { alpha: true });
    if (!ctx) return;
    this.ctx = ctx;
    const s = this.design.state();
    this.scene = s.scene;
    this.motion = s.motion;

    this.zone.runOutsideAngular(() => {
      this.resize();
      this.readColors();
      this.build();

      const on = <K extends keyof WindowEventMap>(ev: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
        window.addEventListener(ev, fn as EventListener, opts);
        this.cleanup.push(() => window.removeEventListener(ev, fn as EventListener));
      };

      let resizeTimer: any;
      on('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { this.resize(); this.build(); if (!this.running) this.frame(performance.now()); }, 150);
      });
      on('pointermove', (e) => {
        this.tmx = (e.clientX / this.w) * 2 - 1;
        this.tmy = (e.clientY / this.h) * 2 - 1;
      }, { passive: true });
      on('scroll', () => { this.tScroll = window.scrollY; }, { passive: true });
      on('design-change' as any, () => {
        // body class swap has already happened; read on next frame so styles are recalculated
        requestAnimationFrame(() => { this.readColors(); if (!this.running) this.frame(performance.now()); });
      });

      const onVis = () => this.syncLoop();
      document.addEventListener('visibilitychange', onVis);
      this.cleanup.push(() => document.removeEventListener('visibilitychange', onVis));

      // Theme (light/dark) is toggled by class on <body>; watch it to refresh colours.
      // Body classes also flip on cursor hover, so only react when a theme class changed.
      const themeKey = () => Array.from(document.body.classList).filter((c) => c.startsWith('theme-') || c === 'light-theme').join(' ');
      let lastKey = themeKey();
      const mo = new MutationObserver(() => {
        const key = themeKey();
        if (key === lastKey) return;
        lastKey = key;
        this.readColors();
        if (!this.running) this.frame(performance.now());
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      this.cleanup.push(() => mo.disconnect());

      this.syncLoop();
      if (!this.running) this.frame(performance.now());
      requestAnimationFrame(() => this.canvasRef.nativeElement.classList.add('ready'));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.running = false;
    this.cleanup.forEach((fn) => fn());
  }

  // ───────────────────────── setup ─────────────────────────

  private get is3d(): boolean {
    return this.scene === 'galaxy' || this.scene === 'waves' || this.scene === 'network';
  }

  private syncLoop(): void {
    const shouldRun = this.is3d && this.motion && !document.hidden;
    if (shouldRun && !this.running) {
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.loop(t));
    } else if (!shouldRun && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
    if (!shouldRun && this.ctx) this.frame(performance.now()); // static frame (or clear)
  }

  private resize(): void {
    const c = this.canvasRef.nativeElement;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    c.width = Math.round(this.w * this.dpr);
    c.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private readColors(): void {
    const cs = getComputedStyle(document.body);
    const blue = cs.getPropertyValue('--blue').trim() || '#3b82f6';
    const cyan = cs.getPropertyValue('--cyan').trim() || '#06b6d4';
    this.colors = [blue, cyan];
    this.alphaMul = document.body.classList.contains('light-theme') ? 0.55 : 1;
  }

  /** Particle budget scales with screen area so phones stay smooth. */
  private budget(base: number): number {
    const area = (this.w * this.h) / (1440 * 900);
    return Math.round(base * Math.min(1, Math.max(0.35, area)));
  }

  private build(): void {
    this.points = [];
    this.links = [];
    const rnd = Math.random;

    if (this.scene === 'galaxy') {
      const n = this.budget(1400);
      const arms = 3;
      for (let i = 0; i < n; i++) {
        const r = Math.pow(rnd(), 0.6) * 2.4 + 0.08;
        const arm = (i % arms) * ((Math.PI * 2) / arms);
        const spin = r * 2.1;
        const spread = (rnd() - 0.5) * 0.55 * (1.2 - r / 3);
        const a = arm + spin + spread;
        this.points.push({
          x: Math.cos(a) * r + (rnd() - 0.5) * 0.12,
          y: (rnd() - 0.5) * 0.16 * (2.6 - r),
          z: Math.sin(a) * r + (rnd() - 0.5) * 0.12,
          c: r < 0.9 ? 1 : (rnd() > 0.5 ? 0 : 1),
          s: rnd() * 1.4 + 0.6,
        });
      }
    } else if (this.scene === 'waves') {
      const cols = this.w < 768 ? 36 : 64;
      const rows = this.w < 768 ? 22 : 34;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          this.points.push({
            x: (i / (cols - 1) - 0.5) * 6.5,
            y: 0,
            z: (j / (rows - 1) - 0.5) * 4.5,
            c: (i + j) % 3 === 0 ? 1 : 0,
            s: 1.3,
          });
        }
      }
    } else if (this.scene === 'network') {
      const n = this.budget(260);
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 2;
        const rad = Math.sqrt(1 - y * y);
        const th = golden * i;
        const R = 1.45 + (rnd() - 0.5) * 0.08;
        this.points.push({ x: Math.cos(th) * rad * R, y: y * R, z: Math.sin(th) * rad * R, c: i % 4 === 0 ? 1 : 0, s: rnd() * 1.2 + 1.2 });
      }
      const maxD2 = Math.pow(0.42, 2);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = this.points[i], b = this.points[j];
          const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
          if (d2 < maxD2) this.links.push([i, j]);
        }
      }
    }
    this.proj = new Float32Array(this.points.length * 4);
  }

  // ───────────────────────── render ─────────────────────────

  private loop(now: number): void {
    if (!this.running) return;
    this.frame(now);
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    if (this.motion) this.t += dt;

    // ease towards input targets for buttery motion
    const k = 1 - Math.pow(0.001, dt || 0.016);
    this.mx += (this.tmx - this.mx) * k * 0.35;
    this.my += (this.tmy - this.my) * k * 0.35;
    this.scroll += (this.tScroll - this.scroll) * k * 0.5;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.is3d || !this.points.length) return;

    const scrollF = this.scroll / Math.max(1, document.documentElement.scrollHeight - this.h);
    let rotY = 0, rotX = 0, camD = 4.2, cx = this.w / 2, cy = this.h / 2;

    if (this.scene === 'galaxy') {
      rotY = this.t * 0.06 + this.mx * 0.35 + scrollF * 2.2;
      rotX = 1.05 + this.my * 0.18 - scrollF * 0.5;
      cx = this.w * (this.w > 1024 ? 0.68 : 0.5);
      cy = this.h * 0.5;
    } else if (this.scene === 'waves') {
      rotY = this.mx * 0.25 + scrollF * 0.6;
      rotX = 0.42 + this.my * 0.08;
      camD = 3.4;
      cy = this.h * 0.62;
      // animate heights
      const t = this.t;
      for (const p of this.points) {
        p.y = Math.sin(p.x * 1.3 + t * 1.1) * 0.18 + Math.cos(p.z * 1.7 + t * 0.8) * 0.14 + Math.sin((p.x + p.z) * 0.9 - t * 0.6) * 0.1;
      }
    } else {
      rotY = this.t * 0.12 + this.mx * 0.6 + scrollF * 3;
      rotX = 0.25 + this.my * 0.4;
      cx = this.w * (this.w > 1024 ? 0.7 : 0.5);
      camD = 4.6;
    }

    const f = Math.min(this.w, this.h) * (this.scene === 'waves' ? 0.85 : 0.62);
    const sy = Math.sin(rotY), cyR = Math.cos(rotY);
    const sx = Math.sin(rotX), cxR = Math.cos(rotX);
    const pr = this.proj;

    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      // rotate Y then X
      const x1 = p.x * cyR - p.z * sy;
      const z1 = p.x * sy + p.z * cyR;
      const y2 = p.y * cxR - z1 * sx;
      const z2 = p.y * sx + z1 * cxR + camD;
      const o = i * 4;
      if (z2 < 0.2) { pr[o + 2] = 0; continue; }
      const sc = f / z2;
      pr[o] = cx + x1 * sc;
      pr[o + 1] = cy + y2 * sc;
      pr[o + 2] = sc;
      pr[o + 3] = z2;
    }

    const near = camD - 2.4, far = camD + 2.4;
    const depthAlpha = (z: number) => Math.max(0.05, Math.min(1, 1 - (z - near) / (far - near)));

    // links (network scene) batched into 3 alpha buckets
    if (this.links.length) {
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = this.colors[0];
      for (let b = 0; b < 3; b++) {
        ctx.globalAlpha = (0.06 + b * 0.09) * this.alphaMul;
        ctx.beginPath();
        for (const [i, j] of this.links) {
          const a = depthAlpha((pr[i * 4 + 3] + pr[j * 4 + 3]) / 2);
          if (Math.min(2, Math.floor(a * 3)) !== b) continue;
          if (!pr[i * 4 + 2] || !pr[j * 4 + 2]) continue;
          ctx.moveTo(pr[i * 4], pr[i * 4 + 1]);
          ctx.lineTo(pr[j * 4], pr[j * 4 + 1]);
        }
        ctx.stroke();
      }
    }

    // points batched by colour × 4 depth buckets → only 8 fill calls per frame
    const base = this.scene === 'waves' ? 0.022 : 0.018;
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = this.colors[c];
      for (let b = 0; b < 4; b++) {
        ctx.globalAlpha = (0.15 + b * 0.22) * this.alphaMul;
        ctx.beginPath();
        for (let i = 0; i < this.points.length; i++) {
          const p = this.points[i];
          if (p.c !== c) continue;
          const o = i * 4;
          const sc = pr[o + 2];
          if (!sc) continue;
          const a = depthAlpha(pr[o + 3]);
          if (Math.min(3, Math.floor(a * 4)) !== b) continue;
          const size = Math.max(0.6, p.s * sc * base);
          const px = pr[o], py = pr[o + 1];
          if (px < -10 || py < -10 || px > this.w + 10 || py > this.h + 10) continue;
          ctx.rect(px - size / 2, py - size / 2, size, size);
        }
        ctx.fill();
      }
    }

    // soft core glow for galaxy / network
    if (this.scene !== 'waves') {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, f * 0.55);
      g.addColorStop(0, this.colors[1]);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.07 * this.alphaMul;
      ctx.fillStyle = g;
      ctx.fillRect(cx - f, cy - f, f * 2, f * 2);
    }
    ctx.globalAlpha = 1;
  }
}
