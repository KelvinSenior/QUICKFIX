import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { IconComponent } from '../icon/icon.component';

let nextId = 0;

/**
 * A list of short tags (e.g. skills) as a form control. Type and press Enter or comma
 * to add; Backspace in an empty box removes the last tag.
 */
@Component({
  selector: 'qf-tag-input',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TagInputComponent), multi: true },
  ],
  template: `
    <label class="label" [for]="id">{{ label() }}</label>
    <div class="box" [class.disabled]="disabled()">
      <ul class="tags" [attr.aria-label]="label()">
        @for (tag of tags(); track tag) {
          <li class="tag">
            {{ tag }}
            <button type="button" [attr.aria-label]="'Remove ' + tag" (click)="remove(tag)" [disabled]="disabled()">
              <qf-icon name="x" [size]="14" />
            </button>
          </li>
        }
      </ul>
      <input
        [id]="id"
        [placeholder]="tags().length >= max() ? '' : placeholder()"
        [disabled]="disabled() || tags().length >= max()"
        [attr.aria-describedby]="id + '-hint'"
        (keydown)="onKey($event)"
        (blur)="commit($event); onTouched()"
        maxlength="40"
      />
    </div>
    <p class="hint" [id]="id + '-hint'">{{ hint() }} {{ tags().length }}/{{ max() }}</p>
  `,
  styles: `
    :host { display: grid; gap: var(--qf-space-2); }
    .label { font-size: var(--qf-text-sm); font-weight: var(--qf-weight-semibold); }
    .box {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--qf-space-2);
      min-height: 46px;
      padding: 6px var(--qf-space-2);
      background: var(--qf-color-surface);
      border: 1px solid var(--qf-color-border-strong);
      border-radius: var(--qf-radius-md);
      box-shadow: var(--qf-shadow-xs);
    }
    .box:focus-within { border-color: var(--qf-color-primary); box-shadow: var(--qf-focus-ring); }
    .tags { display: contents; list-style: none; }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 6px 4px 10px;
      font-size: var(--qf-text-sm);
      font-weight: var(--qf-weight-medium);
      color: var(--qf-blue-800);
      background: var(--qf-color-primary-soft);
      border-radius: var(--qf-radius-full);
    }
    .tag button {
      display: inline-flex;
      padding: 2px;
      color: inherit;
      background: none;
      border: 0;
      border-radius: 50%;
      cursor: pointer;
    }
    .tag button:hover { background: var(--qf-blue-100); }
    input {
      flex: 1;
      min-width: 140px;
      padding: 6px;
      font: inherit;
      border: 0;
      outline: none;
      background: transparent;
    }
    .hint { font-size: var(--qf-text-sm); color: var(--qf-color-text-muted); }
  `,
})
export class TagInputComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly placeholder = input('Type and press Enter');
  readonly hint = input('');
  readonly max = input(15);

  protected readonly id = `qf-tags-${nextId++}`;
  protected readonly tags = signal<string[]>([]);
  protected readonly disabled = signal(false);
  private onChange: (value: string[]) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: string[] | null): void {
    this.tags.set(value ?? []);
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected onKey(event: KeyboardEvent): void {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.commit(event);
    } else if (event.key === 'Backspace' && !input.value && this.tags().length) {
      this.remove(this.tags()[this.tags().length - 1]!);
    }
  }

  protected commit(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    input.value = '';
    if (value.length < 2 || this.tags().length >= this.max()) {
      return;
    }
    if (this.tags().some((tag) => tag.toLowerCase() === value.toLowerCase())) {
      return;
    }
    this.update([...this.tags(), value]);
  }

  protected remove(tag: string): void {
    this.update(this.tags().filter((t) => t !== tag));
  }

  private update(tags: string[]): void {
    this.tags.set(tags);
    this.onChange(tags);
    this.onTouched();
  }
}
