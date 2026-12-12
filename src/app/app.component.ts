import { Component, AfterViewInit, Inject, PLATFORM_ID, NgZone, OnDestroy } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NavbarComponent } from './components/navbar/navbar.component';
import { FooterComponent } from './components/footer/footer.component';
import { ChatbotComponent } from './components/chatbot/chatbot.component';
import { Background3dComponent } from './components/background3d/background3d.component';
import { StyleSwitcherComponent } from './components/style-switcher/style-switcher.component';
import { DesignService } from './services/design.service';
import { FxLayerComponent } from './components/fx-layer/fx-layer.component';

const INTERACTIVE = 'a, button, .btn, .icon-btn, .nav-logo, .portfolio-card, .tab-btn, .icon-card, .scroll-indicator';
const TILT = '.glass-card:not(.chat-window), .portfolio-card, .job-card';
const MAGNETIC = '.btn, .social-btn, .icon-btn';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    NavbarComponent,
    FooterComponent,
    ChatbotComponent,
    Background3dComponent,
    StyleSwitcherComponent,
    FxLayerComponent,
  ],
  template: `
    <div class="background-blobs"></div>
    <app-background3d></app-background3d>

    <div class="scroll-progress" aria-hidden="true"></div>

    <app-navbar></app-navbar>

    <router-outlet></router-outlet>

    <app-footer></app-footer>
    <app-chatbot></app-chatbot>
    <app-style-switcher></app-style-switcher>
    <app-fx-layer></app-fx-layer>

    <!-- Custom Cursor -->
    <div *ngIf="isBrowser && !isMobile" class="cursor-dot"></div>
    <div *ngIf="isBrowser && !isMobile" class="cursor-outline"></div>
  `,
  styles: []
})
export class AppComponent implements AfterViewInit, OnDestroy {
  isBrowser: boolean;
  isMobile = false;

  private revealObserver?: IntersectionObserver;
  private cleanup: (() => void)[] = [];

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    private router: Router,
    private zone: NgZone,
    _design: DesignService, // instantiate early so saved design applies before first paint
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
    if (this.isBrowser) {
      this.isMobile = this.detectMobile();
      document.body.classList.toggle('no-cursor', !this.isMobile);

      this.router.events.pipe(
        filter(event => event instanceof NavigationEnd)
      ).subscribe(() => {
        setTimeout(() => {
          this.initReveal();
          this.handleInitialScroll();
        }, 100);
      });
    }
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    // All high-frequency listeners live outside the Angular zone:
    // they touch the DOM directly and never need change detection.
    this.zone.runOutsideAngular(() => {
      this.bindPointer();
      this.bindScrollProgress();
      this.bindResize();
    });
    setTimeout(() => {
      this.initReveal();
      this.handleInitialScroll();
    }, 300);
  }

  ngOnDestroy(): void {
    this.cleanup.forEach(fn => fn());
    this.revealObserver?.disconnect();
  }

  private listen(target: EventTarget, ev: string, fn: (e: any) => void, opts: AddEventListenerOptions = { passive: true }): void {
    target.addEventListener(ev, fn, opts);
    this.cleanup.push(() => target.removeEventListener(ev, fn, opts));
  }

  private handleInitialScroll(): void {
    const hash = window.location.hash;
    if (hash) {
      const id = hash.replace(/#|\//g, '');
      const el = id ? document.getElementById(id) : null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  private detectMobile(): boolean {
    const isTouch = window.matchMedia('(hover: none)').matches || navigator.maxTouchPoints > 0;
    return window.innerWidth <= 1024 || isTouch;
  }

  private bindResize(): void {
    let t: any;
    this.listen(window, 'resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const m = this.detectMobile();
        if (m !== this.isMobile) {
          this.zone.run(() => (this.isMobile = m));
          document.body.classList.toggle('no-cursor', !m);
        }
      }, 200);
    });
  }

  // ── Custom cursor + 3D card tilt ──
  private bindPointer(): void {
    let mx = 0, my = 0, ox = 0, oy = 0;
    let dot: HTMLElement | null = null, outline: HTMLElement | null = null;
    let cursorRaf = 0;
    let tiltEl: HTMLElement | null = null;
    let tiltEvent: PointerEvent | null = null;
    let tiltRaf = 0;
    let magEl: HTMLElement | null = null;

    const reduceMotion = () => document.body.classList.contains('reduce-motion');

    // Outline trails the dot with easing for a smooth, "liquid" feel.
    const animateCursor = () => {
      dot ??= document.querySelector<HTMLElement>('.cursor-dot');
      outline ??= document.querySelector<HTMLElement>('.cursor-outline');
      ox += (mx - ox) * 0.2;
      oy += (my - oy) * 0.2;
      if (dot) dot.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
      if (outline) outline.style.transform = `translate3d(${ox}px, ${oy}px, 0) translate(-50%, -50%)`;
      cursorRaf = Math.abs(mx - ox) + Math.abs(my - oy) > 0.1 ? requestAnimationFrame(animateCursor) : 0;
    };

    const applyTilt = () => {
      tiltRaf = 0;
      if (!tiltEl || !tiltEvent) return;
      const r = tiltEl.getBoundingClientRect();
      const px = (tiltEvent.clientX - r.left) / r.width;
      const py = (tiltEvent.clientY - r.top) / r.height;
      // Large panels tilt less so they don't feel wobbly.
      const strength = Math.max(2, Math.min(9, 2400 / Math.max(r.width, r.height)));
      tiltEl.style.setProperty('--ry', `${(px - 0.5) * strength * 2}deg`);
      tiltEl.style.setProperty('--rx', `${(0.5 - py) * strength * 2}deg`);
      tiltEl.style.setProperty('--mx', `${px * 100}%`);
      tiltEl.style.setProperty('--my', `${py * 100}%`);
    };

    const resetTilt = (el: HTMLElement) => {
      el.classList.remove('is-tilting');
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    };

    this.listen(window, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!this.isMobile && !cursorRaf) cursorRaf = requestAnimationFrame(animateCursor);

      const target = (e.target as HTMLElement)?.closest?.(TILT) as HTMLElement | null;
      if (target !== tiltEl) {
        if (tiltEl) resetTilt(tiltEl);
        tiltEl = target && !reduceMotion() ? target : null;
        tiltEl?.classList.add('is-tilting');
      }
      if (tiltEl) {
        tiltEvent = e;
        if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
      }

      // Magnetic buttons: pull gently toward the pointer (uses `translate`, which composes with hover transforms).
      const mag = reduceMotion() ? null : (e.target as HTMLElement)?.closest?.(MAGNETIC) as HTMLElement | null;
      if (mag !== magEl) {
        if (magEl) magEl.style.translate = '';
        magEl = mag;
      }
      if (magEl) {
        const r = magEl.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.25;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.35;
        magEl.style.translate = `${dx}px ${dy}px`;
      }
    });

    this.listen(document, 'mouseleave', () => { if (tiltEl) { resetTilt(tiltEl); tiltEl = null; } });

    this.listen(document, 'mouseover', (e: MouseEvent) => {
      if (this.isMobile) return;
      const hit = (e.target as HTMLElement)?.closest?.(INTERACTIVE);
      document.body.classList.toggle('cursor-hover', !!hit);
    });
    this.listen(window, 'mousedown', () => !this.isMobile && document.body.classList.add('cursor-click'));
    this.listen(window, 'mouseup', () => document.body.classList.remove('cursor-click'));
  }

  // ── Top scroll progress bar ──
  private bindScrollProgress(): void {
    let raf = 0;
    let lastY = window.scrollY;
    let hidden = false;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const bar = document.querySelector<HTMLElement>('.scroll-progress');
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

      // Floating buttons get out of the way while scrolling down; they return on scroll up
      // or near the end of the page (CSS applies this on phones only).
      const delta = y - lastY;
      const nearEnd = max - y < 80;
      if (!hidden && delta > 6 && y > 300 && !nearEnd) hidden = true;
      else if (hidden && (delta < -6 || nearEnd || y < 300)) hidden = false;
      document.body.classList.toggle('fab-hide', hidden);
      if (Math.abs(delta) > 6) lastY = y;
    };
    this.listen(window, 'scroll', () => { if (!raf) raf = requestAnimationFrame(update); });
    update();
  }

  private initReveal(): void {
    this.revealObserver?.disconnect();
    this.revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            obs.unobserve(entry.target); // reveal once, then stop watching
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -50px 0px' }
    );
    document.querySelectorAll('.reveal:not(.visible)').forEach((el) => this.revealObserver!.observe(el));
  }
}
