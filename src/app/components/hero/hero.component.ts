import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, NgZone, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './hero.component.html',
  styleUrls: ['./hero.component.css']
})
export class HeroComponent implements AfterViewInit, OnDestroy {
  @ViewChild('visual') visualRef?: ElementRef<HTMLElement>;
  @ViewChild('role') roleRef?: ElementRef<HTMLElement>;
  private typeTimer: any;

  roles = [
    'Full Stack & Mobile Developer',
    'Spring Boot & API Engineer',
    'Angular / React Developer',
    'Flutter App Builder',
  ];
  private isBrowser: boolean;
  private raf = 0;
  private off?: () => void;

  firstName = 'Choeun'.split('');
  lastName = 'Lyhuoy'.split('');

  iconCards = [
    { icon: 'assets/angular.svg',    label: 'Angular' },
    { icon: 'assets/react.svg',      label: 'React.js' },
    { icon: 'assets/flutter.svg',    label: 'Flutter' },
    { icon: 'assets/java.svg',       label: 'Java' },
    { icon: 'assets/springboot.svg', label: 'Spring Boot' },
    { icon: 'assets/nestjs.svg',     label: 'NestJS' },
    { icon: 'assets/grails.svg',     label: 'Grails' },
    { icon: 'assets/groovy.svg',     label: 'Groovy', invert: true },
    { icon: 'assets/mysql.svg',      label: 'MySQL', invert: true },
    { icon: 'assets/redis.svg',      label: 'Redis' },
    { icon: 'assets/rabbitmq.svg',   label: 'RabbitMQ' },
    { icon: 'assets/postman.svg',    label: 'REST API' },
    { icon: 'assets/docker.svg',     label: 'Deploy' },
    { icon: 'assets/github.svg',     label: 'GitHub', invert: true },
    { icon: 'assets/swagger.svg',    label: 'Swagger' },
    { icon: 'assets/mobiledev.svg',  label: 'Mobile Dev' }
  ];

  stats = [
    { num: 'IT', label: 'RUPP Graduate' },
    { num: '2+', label: 'Web Apps Built' },
    { num: '3+', label: 'Years Experience' },
    { num: '10+', label: 'Tech Stack' }
  ];

  constructor(@Inject(PLATFORM_ID) platformId: Object, private zone: NgZone, private host: ElementRef<HTMLElement>) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.zone.runOutsideAngular(() => {
      this.bindOrbTilt();
      this.typeRoles();
      setTimeout(() => {
        this.host.nativeElement.querySelectorAll<HTMLElement>('.stat-num').forEach((el, index) => {
          setTimeout(() => { el.classList.add('animated'); this.countUp(el); }, index * 120);
        });
      }, 900);
    });
  }

  /** Typewriter that cycles through roles. Writes text directly → zero change detection. */
  private typeRoles(): void {
    let r = 0, i = this.roles[0].length, deleting = true;
    const step = () => {
      const el = this.roleRef?.nativeElement;
      if (!el) return;
      const word = this.roles[r];
      i += deleting ? -1 : 1;
      el.textContent = word.slice(0, i);
      let delay = deleting ? 28 : 55;
      if (!deleting && i === word.length) { deleting = true; delay = 2200; }
      else if (deleting && i === 0) { deleting = false; r = (r + 1) % this.roles.length; delay = 350; }
      this.typeTimer = setTimeout(step, delay);
    };
    this.typeTimer = setTimeout(step, 3000);
  }

  /** "10+" counts 0 → 10 then shows the suffix. Non-numeric values (e.g. "IT") are left as-is. */
  private countUp(el: HTMLElement): void {
    const m = /^(\d+)(.*)$/.exec(el.textContent?.trim() || '');
    if (!m || document.body.classList.contains('reduce-motion')) return;
    const target = +m[1], suffix = m[2], dur = 1400;
    let start = -1;
    const frame = (now: number) => {
      if (start < 0) start = now; // use the frame clock itself, never performance.now() (can be ahead → negative progress)
      const p = Math.max(0, Math.min(1, (now - start) / dur));
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  ngOnDestroy(): void {
    clearTimeout(this.typeTimer);
    cancelAnimationFrame(this.raf);
    this.off?.();
  }

  /** Smooth 3D orb tilt that follows the pointer. Runs outside Angular: no change detection per move. */
  private bindOrbTilt(): void {
    const section = this.host.nativeElement;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      const el = this.visualRef?.nativeElement;
      if (el) {
        el.style.transform = `perspective(1200px) rotateY(${cx * 14}deg) rotateX(${-cy * 14}deg) translate3d(${cx * 12}px, ${cy * 12}px, 0)`;
      }
      this.raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || document.body.classList.contains('reduce-motion')) return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      if (!this.raf) this.raf = requestAnimationFrame(tick);
    };
    const onLeave = () => { tx = 0; ty = 0; if (!this.raf) this.raf = requestAnimationFrame(tick); };
    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerleave', onLeave);
    this.off = () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }

  scrollTo(sectionId: string): void {
    if (!this.isBrowser) return;
    const el = document.getElementById(sectionId);
    if (!el) return;

    el.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

    if (history.pushState) {
      history.pushState(null, '', `#${sectionId}`);
    } else {
      location.hash = sectionId;
    }
  }
}
