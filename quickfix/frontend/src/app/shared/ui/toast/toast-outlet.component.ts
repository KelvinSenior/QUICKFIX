import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { IconComponent } from '../icon/icon.component';
import { ToastService } from './toast.service';

@Component({
  selector: 'qf-toast-outlet',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" aria-live="polite" aria-atomic="false">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'tone-' + toast.tone">
          <qf-icon
            [name]="toast.tone === 'success' ? 'circle-check' : toast.tone === 'danger' ? 'circle-alert' : 'info'"
            [size]="20"
          />
          <p>{{ toast.message }}</p>
          <button type="button" class="close" aria-label="Dismiss" (click)="toasts.dismiss(toast.id)">
            <qf-icon name="x" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed;
      z-index: 1100;
      left: 50%;
      bottom: calc(var(--qf-bottom-nav-height) + var(--qf-space-4) + env(safe-area-inset-bottom));
      transform: translateX(-50%);
      display: grid;
      gap: var(--qf-space-2);
      width: min(420px, calc(100vw - 2rem));
    }
    @media (min-width: 768px) {
      .stack { left: auto; right: var(--qf-space-6); bottom: var(--qf-space-6); transform: none; }
    }
    .toast {
      display: flex;
      align-items: center;
      gap: var(--qf-space-3);
      padding: var(--qf-space-3) var(--qf-space-3) var(--qf-space-3) var(--qf-space-4);
      color: #fff;
      background: var(--qf-gray-900);
      border-radius: var(--qf-radius-md);
      box-shadow: var(--qf-shadow-lg);
      font-size: var(--qf-text-sm);
      animation: qf-toast-in var(--qf-duration-slow) var(--qf-ease);
    }
    .tone-success qf-icon { color: #4ade80; }
    .tone-danger qf-icon { color: #f87171; }
    .tone-info qf-icon { color: var(--qf-blue-300); }
    p { flex: 1; }
    .close {
      display: inline-flex;
      padding: 6px;
      color: var(--qf-gray-400);
      background: transparent;
      border: 0;
      border-radius: var(--qf-radius-sm);
      cursor: pointer;
    }
    .close:hover { color: #fff; background: rgb(255 255 255 / 0.1); }
    @keyframes qf-toast-in {
      from { opacity: 0; transform: translateY(8px) scale(0.98); }
    }
  `,
})
export class ToastOutletComponent {
  protected readonly toasts = inject(ToastService);
}
