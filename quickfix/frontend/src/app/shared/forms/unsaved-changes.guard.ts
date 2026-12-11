import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Observable } from 'rxjs';

import { DialogService } from '../ui/dialog/dialog.service';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Ask before leaving a page whose form has unsaved edits. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (
  component,
): Observable<boolean> | boolean => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }
  return inject(DialogService).confirm({
    title: 'Leave without saving?',
    message: "You have changes that haven't been saved. If you leave now, they'll be lost.",
    confirmLabel: 'Leave page',
    cancelLabel: 'Stay',
    tone: 'danger',
  });
};
