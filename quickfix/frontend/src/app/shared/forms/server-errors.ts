import { FormGroup } from '@angular/forms';

import { ApiError } from '../../core/api/api';

/**
 * Show API field errors next to the matching form controls. Returns a message for the
 * form as a whole when the error isn't tied to a visible field (or null if it was).
 */
export function applyServerErrors(form: FormGroup, error: ApiError): string | null {
  let unplaced: string | null = null;
  let placedAny = false;
  for (const [field, messages] of Object.entries(error.errors ?? {})) {
    const control = form.get(field);
    if (control && messages.length) {
      control.setErrors({ server: messages[0] });
      control.markAsTouched();
      placedAny = true;
    } else if (!unplaced && messages.length) {
      unplaced = messages[0];
    }
  }
  if (unplaced) {
    return unplaced;
  }
  return placedAny ? null : error.detail;
}
