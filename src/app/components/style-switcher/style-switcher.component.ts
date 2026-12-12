import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DESIGN_PRESETS, DesignPreset, DesignService, Palette, Scene, Corners } from '../../services/design.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-style-switcher',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button class="ss-toggle" (click)="open = !open" [class.open]="open"
            aria-label="Customize design" [attr.aria-expanded]="open">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/>
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.75 1.5-1.5 0-.39-.15-.74-.39-1.01-.24-.27-.38-.62-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.97-4.5-9-10-9z"/>
      </svg>
    </button>

    <div class="ss-backdrop" *ngIf="open" (click)="open = false"></div>

    <aside class="ss-panel" [class.open]="open" role="dialog" aria-label="Design settings">
      <header class="ss-head">
        <div>
          <p class="ss-kicker">Customize</p>
          <h3>Design Versions</h3>
        </div>
        <button class="ss-close" (click)="open = false" aria-label="Close">✕</button>
      </header>

      <section class="ss-section">
        <p class="ss-label">Presets</p>
        <div class="ss-presets">
          <button *ngFor="let p of presets" class="ss-preset" [class.active]="design.isPresetActive(p)" (click)="pick(p)">
            <span class="ss-swatch" [attr.data-p]="p.palette"></span>
            <span class="ss-preset-text">
              <strong>{{ p.name }}</strong>
              <small>{{ p.desc }}</small>
            </span>
          </button>
        </div>
      </section>

      <section class="ss-section">
        <p class="ss-label">Accent colour</p>
        <div class="ss-row">
          <button *ngFor="let c of palettes" class="ss-dot" [attr.data-p]="c.id" [title]="c.label"
                  [class.active]="design.state().palette === c.id" (click)="design.update({ palette: c.id })"></button>
        </div>
      </section>

      <section class="ss-section">
        <p class="ss-label">Background</p>
        <div class="ss-chips">
          <button *ngFor="let s of scenes" class="ss-chip" [class.active]="design.state().scene === s.id"
                  (click)="design.update({ scene: s.id })">{{ s.label }}</button>
        </div>
      </section>

      <section class="ss-section">
        <p class="ss-label">Corners</p>
        <div class="ss-chips">
          <button *ngFor="let c of corners" class="ss-chip" [class.active]="design.state().corners === c.id"
                  (click)="design.update({ corners: c.id })">{{ c.label }}</button>
        </div>
      </section>

      <section class="ss-section ss-switch-row">
        <span>
          <strong>Animations</strong>
          <small>Turn off for a calmer, lighter page</small>
        </span>
        <button class="ss-switch" role="switch" [attr.aria-checked]="design.state().motion"
                [class.on]="design.state().motion" (click)="design.update({ motion: !design.state().motion })">
          <span></span>
        </button>
      </section>
    </aside>
  `,
  styleUrls: ['./style-switcher.component.css'],
})
export class StyleSwitcherComponent {
  open = false;
  presets = DESIGN_PRESETS;
  palettes: { id: Palette; label: string }[] = [
    { id: 'ocean', label: 'Ocean' }, { id: 'emerald', label: 'Emerald' },
    { id: 'nebula', label: 'Nebula' }, { id: 'sunset', label: 'Sunset' },
  ];
  scenes: { id: Scene; label: string }[] = [
    { id: 'galaxy', label: '3D Galaxy' }, { id: 'waves', label: '3D Waves' }, { id: 'network', label: '3D Network' },
    { id: 'grid', label: 'Grid' }, { id: 'clean', label: 'Clean' },
  ];
  corners: { id: Corners; label: string }[] = [
    { id: 'default', label: 'Soft' }, { id: 'sharp', label: 'Sharp' }, { id: 'playful', label: 'Round' },
  ];

  constructor(public design: DesignService, private toast: ToastService) {}

  pick(p: DesignPreset): void {
    this.design.applyPreset(p);
    this.toast.show('🎨', `Design version: ${p.name}`, p.desc);
  }

  @HostListener('window:open-style-switcher')
  show(): void { this.open = true; }

  @HostListener('document:keydown.escape')
  close(): void { this.open = false; }
}
