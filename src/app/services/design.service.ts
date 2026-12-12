import { Injectable, signal } from '@angular/core';

export type Palette = 'ocean' | 'emerald' | 'nebula' | 'sunset';
export type Scene = 'galaxy' | 'waves' | 'network' | 'grid' | 'clean';
export type Corners = 'default' | 'sharp' | 'playful';

export interface DesignState {
  palette: Palette;
  scene: Scene;
  corners: Corners;
  motion: boolean;
}

/** A named "design version": one click applies palette + scene + corners together. */
export interface DesignPreset extends Omit<DesignState, 'motion'> {
  id: string;
  name: string;
  desc: string;
}

export const DESIGN_PRESETS: DesignPreset[] = [
  { id: 'v1', name: 'Cosmic',   desc: 'Ocean blue · 3D galaxy',    palette: 'ocean',   scene: 'galaxy',  corners: 'default' },
  { id: 'v2', name: 'Aurora',   desc: 'Emerald · 3D wave field',   palette: 'emerald', scene: 'waves',   corners: 'playful' },
  { id: 'v3', name: 'Nebula',   desc: 'Purple · 3D network',       palette: 'nebula',  scene: 'network', corners: 'default' },
  { id: 'v4', name: 'Sunset',   desc: 'Warm orange · 3D waves',    palette: 'sunset',  scene: 'waves',   corners: 'sharp' },
  { id: 'v5', name: 'Blueprint',desc: 'Minimal grid · no motion',  palette: 'ocean',   scene: 'grid',    corners: 'sharp' },
];

const STORAGE_KEY = 'design-state';
const PALETTE_CLASSES = ['theme-emerald', 'theme-purple', 'theme-sunset'];
const SCENE_CLASSES = ['bg-grid', 'bg-clean', 'bg-3d'];
const CORNER_CLASSES = ['corners-sharp', 'corners-playful'];

@Injectable({ providedIn: 'root' })
export class DesignService {
  private readonly prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  readonly state = signal<DesignState>(this.load());

  constructor() {
    this.apply(this.state());
  }

  update(patch: Partial<DesignState>): void {
    const next = { ...this.state(), ...patch };
    this.state.set(next);
    this.apply(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  }

  applyPreset(p: DesignPreset): void {
    this.update({ palette: p.palette, scene: p.scene, corners: p.corners });
  }

  /** Apply the next preset in the list; returns its name. */
  cyclePreset(): string {
    const idx = DESIGN_PRESETS.findIndex((p) => this.isPresetActive(p));
    const next = DESIGN_PRESETS[(idx + 1) % DESIGN_PRESETS.length];
    this.applyPreset(next);
    return next.name;
  }

  isPresetActive(p: DesignPreset): boolean {
    const s = this.state();
    return s.palette === p.palette && s.scene === p.scene && s.corners === p.corners;
  }

  private load(): DesignState {
    const fallback: DesignState = {
      palette: 'ocean', scene: 'galaxy', corners: 'default', motion: !this.prefersReducedMotion,
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  private apply(s: DesignState): void {
    if (typeof document === 'undefined') return;
    const b = document.body.classList;
    b.remove(...PALETTE_CLASSES, ...SCENE_CLASSES, ...CORNER_CLASSES);

    const paletteClass = { ocean: '', emerald: 'theme-emerald', nebula: 'theme-purple', sunset: 'theme-sunset' }[s.palette];
    if (paletteClass) b.add(paletteClass);

    if (s.scene === 'grid') b.add('bg-grid');
    else if (s.scene === 'clean') b.add('bg-clean');
    else b.add('bg-3d');

    if (s.corners !== 'default') b.add(`corners-${s.corners}`);
    b.toggle('reduce-motion', !s.motion);

    // Let the 3D scene re-read CSS colours after the class swap.
    window.dispatchEvent(new CustomEvent('design-change'));
  }
}
