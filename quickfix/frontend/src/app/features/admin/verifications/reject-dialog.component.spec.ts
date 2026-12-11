import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';

import { RejectDialogComponent } from './reject-dialog.component';

describe('RejectDialogComponent', () => {
  function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [RejectDialogComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { name: 'Djan Electricals' } },
        { provide: DialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(RejectDialogComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const submitWith = async (reason: string) => {
      const textarea = el.querySelector('textarea')!;
      textarea.value = reason;
      textarea.dispatchEvent(new Event('input'));
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { el, close, submitWith };
  }

  it('needs a meaningful reason', async () => {
    const { el, close, submitWith } = setup();
    await submitWith('blurry');
    expect(close).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Use at least 10 characters.');
  });

  it('closes with the trimmed reason', async () => {
    const { close, submitWith } = setup();
    await submitWith('  The ID photo is blurry, please retake it.  ');
    expect(close).toHaveBeenCalledWith('The ID photo is blurry, please retake it.');
  });
});
