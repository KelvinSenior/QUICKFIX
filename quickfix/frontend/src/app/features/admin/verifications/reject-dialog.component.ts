import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';

/** Asks for the reason a submission is rejected. Closes with the reason, or undefined. */
@Component({
  selector: 'qf-reject-dialog',
  imports: [ReactiveFormsModule, FORM_FIELD, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="qf-dialog-title" id="qf-dialog-title">Reject {{ data.name }}'s submission?</h2>
    <p class="qf-dialog-body">
      The professional receives this reason by email and on their dashboard, so say exactly what to fix.
    </p>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="form">
      <qf-form-field label="Reason" hint="At least 10 characters.">
        <textarea qfInput formControlName="reason" rows="4" maxlength="2000"
                  placeholder="e.g. The photo of the ID is blurry. Please upload a clear photo of the front."></textarea>
      </qf-form-field>
      <div class="qf-dialog-actions">
        <button qfButton variant="secondary" type="button" (click)="ref.close()">Cancel</button>
        <button qfButton variant="danger" type="submit">Reject submission</button>
      </div>
    </form>
  `,
  styles: `.form { margin-top: var(--qf-space-5); }`,
})
export class RejectDialogComponent {
  protected readonly data = inject<{ name: string }>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<string>>(DialogRef);
  protected readonly form = inject(NonNullableFormBuilder).group({
    reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ref.close(this.form.getRawValue().reason.trim());
  }
}
