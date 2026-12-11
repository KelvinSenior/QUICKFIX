import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { TagInputComponent } from './tag-input.component';

@Component({
  imports: [ReactiveFormsModule, TagInputComponent],
  template: `<qf-tag-input [formControl]="control" label="Skills" [max]="3" />`,
})
class HostComponent {
  control = new FormControl<string[]>(['Wiring'], { nonNullable: true });
}

describe('TagInputComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const type = async (value: string) => {
      input.value = value;
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await fixture.whenStable();
    };
    return { fixture, input, type, control: fixture.componentInstance.control };
  }

  it('adds tags on Enter, ignoring duplicates in any case', async () => {
    const { type, control } = setup();
    await type('  Fault   finding ');
    await type('wiring');
    expect(control.value).toEqual(['Wiring', 'Fault finding']);
  });

  it('stops at the maximum', async () => {
    const { type, control, input } = setup();
    await type('Lighting');
    await type('Solar');
    await type('One too many');
    expect(control.value).toEqual(['Wiring', 'Lighting', 'Solar']);
    expect(input.disabled).toBe(true);
  });

  it('removes a tag with its button', async () => {
    const { fixture, control } = setup();
    fixture.nativeElement.querySelector('button[aria-label="Remove Wiring"]').click();
    expect(control.value).toEqual([]);
  });
});
