import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css']
})
export class FooterComponent implements OnInit, OnDestroy {
  readonly year = new Date().getFullYear();
  readonly version = '2.0.0';
  readonly email = 'choeunlyhuoy@gmail.com';
  readonly phone = '+885 71 591 9535';

  readonly phoneHref = 'tel:' + this.phone.replace(/\s+/g, '');

  localTime = '';
  private clockTimer: any;

  nav = [
    { label: 'Home',       id: 'home' },
    { label: 'Services',   id: 'services' },
    { label: 'Portfolio',  id: 'portfolio' },
    { label: 'About',      id: 'about' },
    { label: 'Skills',     id: 'skills' },
    { label: 'Experience', id: 'career' },
    { label: 'Contact',    id: 'contact' },
  ];

  services = [
    'Backend Development',
    'Frontend Development',
    'RESTful API Engineering',
    'Mobile Apps (Flutter)',
    'Database Management',
  ];

  builtWith = ['Angular 17', 'TypeScript', 'Canvas 3D', 'CSS'];

  socials = [
    { icon: 'assets/github.svg',    label: 'GitHub',    url: 'https://github.com/ChoeunLyhuoy' },
    { icon: 'assets/linkedin.svg',  label: 'LinkedIn',  url: 'https://linkedin.com/' },
    { icon: 'assets/telegram.svg',  label: 'Telegram',  url: 'https://t.me/ChLyhuoy' },
    { icon: 'assets/instagram.svg', label: 'Instagram', url: 'https://www.instagram.com/choeun_lyhuoy?igsh=MXZpOTBlbXMxNXB2dQ%3D%3D&utm_source=qr' },
    { icon: 'assets/facebook.svg',  label: 'Facebook',  url: 'https://www.facebook.com/share/1DfX2tVigA/?mibextid=wwXIfr' }
  ];

  constructor(private toast: ToastService) {}

  ngOnInit(): void {
    this.tick();
    this.clockTimer = setInterval(() => this.tick(), 30_000);
  }

  ngOnDestroy(): void {
    clearInterval(this.clockTimer);
  }

  /** Phnom Penh local time, so visitors abroad know when to expect a reply. */
  private tick(): void {
    try {
      this.localTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit',
      }).format(new Date());
    } catch {
      this.localTime = '';
    }
  }

  copyEmail(ev: MouseEvent): void {
    const done = () => {
      this.toast.show('📋', 'Email copied', this.email);
      window.dispatchEvent(new CustomEvent('fx-burst', { detail: { x: ev.clientX, y: ev.clientY, count: 30 } }));
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(this.email).then(done, () => (window.location.href = `mailto:${this.email}`));
    } else {
      window.location.href = `mailto:${this.email}`;
    }
  }

  cvOpened(): void {
    this.toast.show('📥', 'Opening CV…', 'Thanks for your interest!');
  }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
