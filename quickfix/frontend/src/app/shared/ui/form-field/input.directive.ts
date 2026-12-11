import { DestroyRef, Directive, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';

let nextId = 0;

/**
 * Marks the control inside a <qf-form-field>. Gives it a stable id, the shared input
 * styling, and the aria attributes that link it to its label, hint and error.
 */
@Directive({
  selector: 'input[qfInput], textarea[qfInput], select[qfInput]',
  host: {
    class: 'qf-input',
    '[id]': 'id',
    '[attr.aria-invalid]': 'invalidShown() ? "true" : null',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class InputDirective implements OnInit {
  readonly id = `qf-input-${nextId++}`;
  readonly ngControl = inject(NgControl, { optional: true, self: true });

  /** Bumped on every control event so signal consumers re-read control state. */
  readonly version = signal(0);
  readonly invalidShown = signal(false);
  readonly describedBy = signal<string | null>(null);

  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const control = this.ngControl?.control;
    if (!control) {
      return;
    }
    const sync = () => {
      this.invalidShown.set(control.invalid && control.touched);
      this.version.update((v) => v + 1);
    };
    sync();
    control.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sync);
  }
}
