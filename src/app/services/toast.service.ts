import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  icon: string;
  title: string;
  text?: string;
}

/** Small app-wide notification queue (rendered by FxLayerComponent). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;
  /** When the newest toast appeared (used to dismiss toasts on scroll on phones). */
  lastShownAt = 0;

  show(icon: string, title: string, text?: string, ms = 3600): void {
    const id = ++this.seq;
    this.lastShownAt = Date.now();
    // keep at most 3 on screen
    this.toasts.update((list) => [...list.slice(-2), { id, icon, title, text }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  clear(): void {
    if (this.toasts().length) this.toasts.set([]);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
