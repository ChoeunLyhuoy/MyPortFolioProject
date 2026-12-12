import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../services/toast.service';
import { DesignService, Palette } from '../../services/design.service';
import { ChatbotService } from '../../services/chatbot.service';

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; rot: number; vr: number; square: boolean; }

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/**
 * Interactive "events" layer:
 *  • click sparks           • toast notifications
 *  • keyboard shortcuts (?) • Konami-code party mode
 *  • back-to-top ring       • time-of-day welcome
 * Particle work runs outside Angular so it never triggers change detection.
 */
@Component({
  selector: 'app-fx-layer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './fx-layer.component.html',
  styleUrls: ['./fx-layer.component.css'],
})
export class FxLayerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('fx', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('topRing') topRing?: ElementRef<SVGCircleElement>;

  showShortcuts = false;
  showTop = false;
  readonly ringLen = 2 * Math.PI * 20;

  shortcuts = [
    { keys: ['T'], label: 'Toggle light / dark theme' },
    { keys: ['D'], label: 'Open design versions panel' },
    { keys: ['N'], label: 'Next design version' },
    { keys: ['C'], label: 'Open chat assistant' },
    { keys: ['↑'], label: 'Back to top (Shift + ↑)' },
    { keys: ['?'], label: 'Show this help' },
  ];

  private ctx!: CanvasRenderingContext2D;
  private sparks: Spark[] = [];
  private raf = 0;
  private konamiPos = 0;
  private partyTimer: any;
  private cleanup: (() => void)[] = [];

  constructor(
    public toast: ToastService,
    private design: DesignService,
    private chat: ChatbotService,
    private zone: NgZone,
  ) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.canvasRef.nativeElement.getContext('2d');
    if (ctx) this.ctx = ctx;

    this.zone.runOutsideAngular(() => {
      const on = (t: EventTarget, ev: string, fn: (e: any) => void, opts: AddEventListenerOptions = { passive: true }) => {
        t.addEventListener(ev, fn, opts);
        this.cleanup.push(() => t.removeEventListener(ev, fn, opts));
      };
      this.resize();
      on(window, 'resize', () => this.resize());
      on(window, 'pointerdown', (e: PointerEvent) => this.onPointerDown(e));
      on(window, 'keydown', (e: KeyboardEvent) => this.onKey(e), { passive: false });
      on(window, 'scroll', () => this.onScroll());
      on(window, 'fx-burst', (e: CustomEvent) => this.burst(e.detail?.x ?? window.innerWidth / 2, e.detail?.y ?? window.innerHeight / 2, e.detail?.count ?? 60, true));
    });

    this.greet();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    clearInterval(this.partyTimer);
    this.cleanup.forEach((fn) => fn());
  }

  // ───────── welcome ─────────
  private greet(): void {
    try {
      if (sessionStorage.getItem('greeted')) return;
      sessionStorage.setItem('greeted', '1');
    } catch { /* storage blocked */ }
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    // Phones: skip the welcome toast entirely — on a small screen it covers the hero content.
    if (this.isPhone()) return;
    setTimeout(() => this.toast.show('👋', `${part}, welcome!`,
      'Press ? for keyboard shortcuts, or try the 🎨 button for new design versions.', 6000), 2200);
  }

  // ───────── back to top ─────────
  private isPhone(): boolean {
    return window.innerWidth <= 768 || window.matchMedia('(hover: none)').matches;
  }

  private onScroll(): void {
    // Phones: toasts sit over content, so any scroll (after a short grace period) dismisses them.
    if (this.toast.toasts().length && this.isPhone() && Date.now() - this.toast.lastShownAt > 700) {
      this.zone.run(() => this.toast.clear());
    }
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const show = y > 600;
    if (show !== this.showTop) this.zone.run(() => (this.showTop = show));
    const ring = this.topRing?.nativeElement;
    if (ring) ring.style.strokeDashoffset = String(this.ringLen * (1 - (max > 0 ? y / max : 0)));
  }

  trackToast = (_: number, t: { id: number }) => t.id;

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ───────── keyboard ─────────
  private onKey(e: KeyboardEvent): void {
    // Konami code works anywhere except while typing
    const el = e.target as HTMLElement;
    const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    if (typing) return;

    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    this.konamiPos = key === KONAMI[this.konamiPos] ? this.konamiPos + 1 : (key === KONAMI[0] ? 1 : 0);
    if (this.konamiPos === KONAMI.length) {
      this.konamiPos = 0;
      this.zone.run(() => this.party());
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const run = (fn: () => void) => { e.preventDefault(); this.zone.run(fn); };

    switch (key) {
      case '?': run(() => (this.showShortcuts = !this.showShortcuts)); break;
      case 'Escape': if (this.showShortcuts) run(() => (this.showShortcuts = false)); break;
      case 't': run(() => this.toggleTheme()); break;
      case 'd': run(() => window.dispatchEvent(new CustomEvent('open-style-switcher'))); break;
      case 'n': run(() => this.nextPreset()); break;
      case 'c': run(() => this.chat.toggle()); break;
      case 'ArrowUp': if (e.shiftKey) run(() => this.scrollTop()); break;
    }
  }

  private toggleTheme(): void {
    const isDark = document.body.classList.contains('light-theme'); // becoming dark?
    try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('theme-toggle', { detail: { isDark } }));
    this.toast.show(isDark ? '🌙' : '☀️', isDark ? 'Dark mode' : 'Light mode');
  }

  private nextPreset(): void {
    const name = this.design.cyclePreset();
    this.toast.show('🎨', `Design: ${name}`, 'Press N again for the next version.');
  }

  // ───────── easter egg ─────────
  private party(): void {
    this.toast.show('🎉', 'Secret unlocked: Party mode!', 'You found the Konami code. Enjoy the show.', 5000);
    const original = this.design.state().palette;
    const cycle: Palette[] = ['nebula', 'sunset', 'emerald', 'ocean'];
    let i = 0;
    clearInterval(this.partyTimer);
    this.zone.runOutsideAngular(() => {
      const w = window.innerWidth;
      [0.2, 0.5, 0.8].forEach((fx, k) => setTimeout(() => this.burst(w * fx, window.innerHeight * 0.35, 70, true), k * 250));
      this.partyTimer = setInterval(() => {
        this.zone.run(() => this.design.update({ palette: cycle[i++ % cycle.length] }));
        this.burst(Math.random() * w, Math.random() * window.innerHeight * 0.6, 40, true);
        if (i >= 8) {
          clearInterval(this.partyTimer);
          this.zone.run(() => this.design.update({ palette: original }));
        }
      }, 900);
    });
  }

  // ───────── particles ─────────
  private resize(): void {
    const c = this.canvasRef.nativeElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private onPointerDown(e: PointerEvent): void {
    // Mouse clicks only. On phones/tablets every scroll starts with a finger "pointerdown",
    // which sprayed sparks over the content while scrolling.
    if (e.pointerType !== 'mouse' || this.isPhone()) return;
    const el = e.target as HTMLElement;
    if (el?.closest('input, textarea, select, .chat-window, .ss-panel')) return;
    const interactive = !!el?.closest('a, button, .btn, .portfolio-card, .icon-card');
    this.burst(e.clientX, e.clientY, interactive ? 18 : 10, false);
  }

  private colors(): string[] {
    const cs = getComputedStyle(document.body);
    return [cs.getPropertyValue('--blue').trim(), cs.getPropertyValue('--cyan').trim(), cs.getPropertyValue('--indigo').trim() || '#fff', '#ffffff'];
  }

  /** Spawn particles. `confetti` = bigger, gravity-heavy, multi-colour pieces. */
  burst(x: number, y: number, count: number, confetti: boolean): void {
    if (!this.ctx || document.body.classList.contains('reduce-motion')) return;
    const palette = this.colors();
    for (let i = 0; i < count; i++) {
      const a = confetti ? -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.2 : Math.random() * Math.PI * 2;
      const sp = confetti ? 6 + Math.random() * 9 : 1.5 + Math.random() * 3.5;
      const max = confetti ? 90 + Math.random() * 60 : 28 + Math.random() * 18;
      this.sparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: max, max,
        size: confetti ? 5 + Math.random() * 6 : 2 + Math.random() * 2.5,
        color: palette[(Math.random() * palette.length) | 0],
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, square: confetti && Math.random() > 0.4,
      });
    }
    if (this.sparks.length > 600) this.sparks.splice(0, this.sparks.length - 600);
    if (!this.raf) this.raf = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life--;
      if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
      s.vy += s.square || s.size > 4 ? 0.22 : 0.06;
      s.vx *= 0.97; s.vy *= 0.97;
      s.x += s.vx; s.y += s.vy; s.rot += s.vr;
      ctx.globalAlpha = Math.min(1, (s.life / s.max) * 1.5);
      ctx.fillStyle = s.color;
      if (s.square) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillRect(-s.size / 2, -s.size / 4, s.size, s.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (s.life / s.max + 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    this.raf = this.sparks.length ? requestAnimationFrame(() => this.tick()) : 0;
  }
}
