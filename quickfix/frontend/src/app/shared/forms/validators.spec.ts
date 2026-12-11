import { FormControl, FormGroup } from '@angular/forms';

import { errorMessage } from './error-messages';
import { matchValidator, passwordValidators, phoneValidator } from './validators';

describe('form validators', () => {
  it('requires passwords of at least 10 characters that are not only digits', () => {
    const control = new FormControl('', passwordValidators);
    control.setValue('short');
    expect(control.hasError('minlength')).toBe(true);
    control.setValue('12345678901');
    expect(control.hasError('allNumeric')).toBe(true);
    control.setValue('Sunny-Accra-2026');
    expect(control.valid).toBe(true);
  });

  it.each(['024 123 4567', '+233241234567', '0024 1234 5678'])('accepts phone %s', (value) => {
    expect(phoneValidator(new FormControl(value))).toBeNull();
  });

  it.each(['12', 'call me', '+233-24'])('rejects phone %s', (value) => {
    expect(phoneValidator(new FormControl(value))).toEqual({ phone: true });
  });

  it('flags mismatched confirmations on the confirmation field', () => {
    const form = new FormGroup(
      { password: new FormControl('Sunny-Accra-2026'), confirm: new FormControl('different') },
      { validators: matchValidator('password', 'confirm') },
    );
    expect(form.controls.confirm.hasError('mismatch')).toBe(true);
    form.controls.confirm.setValue('Sunny-Accra-2026');
    expect(form.controls.confirm.errors).toBeNull();
  });

  it('prefers server messages over generic ones', () => {
    expect(errorMessage({ server: 'Email already used.', required: true })).toBe('Email already used.');
    expect(errorMessage({ required: true }, 'Email address')).toBe('Email address is required.');
  });
});
