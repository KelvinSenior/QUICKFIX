import { ValidationErrors } from '@angular/forms';

/** First human-readable message for a control's errors (server errors win). */
export function errorMessage(errors: ValidationErrors | null, label = 'This field'): string | null {
  if (!errors) {
    return null;
  }
  if (typeof errors['server'] === 'string') {
    return errors['server'];
  }
  if (errors['required']) {
    return `${label} is required.`;
  }
  if (errors['email']) {
    return 'Enter a valid email address, e.g. name@example.com.';
  }
  if (errors['minlength']) {
    return `Use at least ${errors['minlength'].requiredLength} characters.`;
  }
  if (errors['maxlength']) {
    return `Use at most ${errors['maxlength'].requiredLength} characters.`;
  }
  if (errors['phone']) {
    return 'Enter a valid phone number, e.g. 024 123 4567.';
  }
  if (errors['allNumeric']) {
    return "Your password can't be only numbers.";
  }
  if (errors['idNumber']) {
    return 'Enter the number exactly as it appears on the document.';
  }
  if (errors['min'] || errors['max']) {
    const { min, max } = errors['min'] ?? errors['max'];
    return min !== undefined ? `Enter ${min} or more.` : `Enter ${max} or less.`;
  }
  if (errors['mismatch']) {
    return "Passwords don't match.";
  }
  return `${label} is invalid.`;
}
