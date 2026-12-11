import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { IconComponent } from '../icon/icon.component';

let nextId = 0;

/** Pick one file as a form control value (File | null). Checks type and size locally. */
@Component({
  selector: 'qf-file-field',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FileFieldComponent), multi: true },
  ],
  template: `
    <span class="label" [id]="id + '-label'">
      {{ label() }}
      @if (!required()) {
        <span class="optional">Optional</span>
      }
    </span>
    <div class="box" [class.has-file]="file()" [class.invalid]="error()">
      <qf-icon [name]="file() ? 'circle-check' : 'briefcase'" [size]="22" class="box-icon" />
      <div class="info">
        @if (file(); as f) {
          <p class="name">{{ f.name }}</p>
          <p class="meta">{{ sizeLabel(f.size) }}</p>
        } @else {
          <p class="name">{{ hint() }}</p>
          <p class="meta">{{ acceptLabel() }} · up to {{ maxMb() }} MB</p>
        }
      </div>
      <label class="pick" [for]="id">{{ file() ? 'Replace' : 'Choose file' }}</label>
      <input
        [id]="id"
        type="file"
        class="qf-visually-hidden"
        [accept]="accept()"
        [attr.aria-labelledby]="id + '-label'"
        [attr.aria-describedby]="error() ? id + '-error' : null"
        [disabled]="disabled()"
        (change)="pick($event)"
      />
      @if (file()) {
        <button type="button" class="clear" (click)="clear()" [attr.aria-label]="'Remove ' + label()">
          <qf-icon name="x" [size]="16" />
        </button>
      }
    </div>
    @if (error(); as message) {
      <p class="error" [id]="id + '-error'" aria-live="polite">{{ message }}</p>
    }
  `,
  styleUrl: './file-field.component.scss',
})
export class FileFieldComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly hint = input('Upload a clear photo or scan');
  readonly accept = input('image/jpeg,image/png,image/webp,application/pdf');
  readonly acceptLabel = input('JPG, PNG, WebP or PDF');
  readonly maxMb = input(10);
  readonly required = input(false, { transform: booleanAttribute });
  /** Message from the parent form (e.g. required, or a server error). */
  readonly externalError = input<string | null>(null, { alias: 'error' });

  protected readonly id = `qf-file-${nextId++}`;
  protected readonly file = signal<File | null>(null);
  protected readonly disabled = signal(false);
  private readonly localError = signal<string | null>(null);
  protected readonly error = () => this.localError() ?? this.externalError();

  private onChange: (file: File | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: File | null): void {
    this.file.set(value);
  }

  registerOnChange(fn: (file: File | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected pick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) {
      return;
    }
    const allowed = this.accept().split(',').map((t) => t.trim());
    if (!allowed.includes(file.type)) {
      this.localError.set(`Choose a ${this.acceptLabel()} file.`);
      return;
    }
    if (file.size > this.maxMb() * 1024 * 1024) {
      this.localError.set(`Files must be ${this.maxMb()} MB or smaller.`);
      return;
    }
    this.localError.set(null);
    this.file.set(file);
    this.onChange(file);
    this.onTouched();
  }

  protected clear(): void {
    this.file.set(null);
    this.onChange(null);
    this.onTouched();
  }

  protected sizeLabel(bytes: number): string {
    return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
  }
}
