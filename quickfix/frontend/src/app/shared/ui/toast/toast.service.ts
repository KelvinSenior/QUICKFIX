import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'info' | 'danger';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

const DISMISS_AFTER_MS = 5000;

/** Short-lived confirmations ("Profile saved"). Rendered by <qf-toast-outlet>. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  private readonly items = signal<Toast[]>([]);
  readonly toasts = this.items.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  error(message: string): void {
    this.show('danger', message);
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((toast) => toast.id !== id));
  }

  private show(tone: ToastTone, message: string): void {
    const id = this.nextId++;
    this.items.update((list) => [...list.slice(-2), { id, tone, message }]);
    setTimeout(() => this.dismiss(id), DISMISS_AFTER_MS);
  }
}
