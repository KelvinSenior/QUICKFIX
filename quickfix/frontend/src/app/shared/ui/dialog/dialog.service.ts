import { Dialog } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

/** Opens accessible modal dialogs (focus trapped, Escape closes, labelled by the title). */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(Dialog);

  open<R, D>(component: ComponentType<unknown>, data: D): Observable<R | undefined> {
    return this.dialog.open<R, D>(component, {
      data,
      panelClass: 'qf-dialog-panel',
      backdropClass: 'qf-dialog-backdrop',
      ariaLabelledBy: 'qf-dialog-title',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      maxWidth: 'calc(100vw - 2rem)',
    }).closed;
  }

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.open<boolean, ConfirmDialogData>(ConfirmDialogComponent, data).pipe(
      map((result) => result === true),
    );
  }
}
