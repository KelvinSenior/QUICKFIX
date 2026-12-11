import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  input,
} from '@angular/core';

import { errorMessage } from '../../forms/error-messages';
import { InputDirective } from './input.directive';

/**
 * Label, control, hint and validation message as one accessible unit.
 *
 *   <qf-form-field label="Email address" hint="We'll send booking updates here.">
 *     <input qfInput type="email" formControlName="email" />
 *   </qf-form-field>
 *
 * Put a button or icon after the input with the `qfFieldSuffix` attribute.
 */
@Component({
  selector: 'qf-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './form-field.component.html',
  styleUrl: './form-field.component.scss',
})
export class FormFieldComponent {
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly optional = input(false, { transform: booleanAttribute });

  protected readonly control = contentChild.required(InputDirective);

  protected readonly error = computed(() => {
    const dir = this.control();
    dir.version();
    const control = dir.ngControl?.control;
    if (!control || !dir.invalidShown()) {
      return null;
    }
    return errorMessage(control.errors, this.label());
  });

  protected readonly hintId = computed(() => `${this.control().id}-hint`);
  protected readonly errorId = computed(() => `${this.control().id}-error`);

  constructor() {
    effect(() => {
      const ids = [this.hint() ? this.hintId() : null, this.error() ? this.errorId() : null];
      this.control().describedBy.set(ids.filter(Boolean).join(' ') || null);
    });
  }
}
