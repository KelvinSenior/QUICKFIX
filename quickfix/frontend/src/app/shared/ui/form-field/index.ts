import { Directive } from '@angular/core';

import { FormFieldComponent } from './form-field.component';
import { InputDirective } from './input.directive';
import { PasswordToggleDirective } from './password-toggle.directive';

/** Marks content projected after the input (icon buttons such as the password toggle). */
@Directive({ selector: '[qfFieldSuffix]', host: { class: 'qf-field-suffix' } })
export class FieldSuffixDirective {}

export { FormFieldComponent, InputDirective, PasswordToggleDirective };

export const FORM_FIELD = [
  FormFieldComponent,
  InputDirective,
  PasswordToggleDirective,
  FieldSuffixDirective,
] as const;
