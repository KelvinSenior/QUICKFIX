import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ButtonComponent, ButtonVariant } from '../button/button.component';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ButtonVariant;
}

/** "Are you sure?" dialog. Closes with true when confirmed. */
@Component({
  selector: 'qf-confirm-dialog',
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="qf-dialog-title" id="qf-dialog-title">{{ data.title }}</h2>
    <p class="qf-dialog-body">{{ data.message }}</p>
    <div class="qf-dialog-actions">
      <button qfButton variant="secondary" type="button" (click)="ref.close(false)">
        {{ data.cancelLabel ?? 'Cancel' }}
      </button>
      <button qfButton [variant]="data.tone ?? 'primary'" type="button" (click)="ref.close(true)" cdkFocusInitial>
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
})
export class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
}
