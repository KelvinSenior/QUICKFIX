import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { EMPTY, filter, finalize, switchMap } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { PricePipe } from '../../../shared/format/money';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { AvatarComponent } from '../../../shared/ui/avatar/avatar.component';
import { BadgeComponent } from '../../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { DialogService } from '../../../shared/ui/dialog/dialog.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AdminApi } from '../data-access/admin.api';
import { AdminDocument, AdminVerificationDetail } from '../data-access/admin.models';
import { RejectDialogComponent } from './reject-dialog.component';
import { SUBMISSION_TONE } from './verification-list.page';

interface LoadedDocument {
  doc: AdminDocument;
  objectUrl: string;
  safeUrl: SafeResourceUrl;
  isPdf: boolean;
}

@Component({
  selector: 'qf-verification-detail-page',
  imports: [
    DatePipe,
    RouterLink,
    PricePipe,
    AlertComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    IconComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verification-detail.page.html',
  styleUrl: './verification-detail.page.scss',
})
export class VerificationDetailPage implements OnInit {
  readonly id = input.required<string>();

  private readonly api = inject(AdminApi);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly tone = SUBMISSION_TONE;
  protected readonly detail = signal<AdminVerificationDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly documents = signal<LoadedDocument[]>([]);
  protected readonly documentError = signal<string | null>(null);
  protected readonly deciding = signal<'approve' | 'reject' | null>(null);

  constructor() {
    // Object URLs hold the document in memory until revoked.
    inject(DestroyRef).onDestroy(() => this.documents().forEach((d) => URL.revokeObjectURL(d.objectUrl)));
  }

  ngOnInit(): void {
    this.api.verification(this.id()).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.loadDocuments(detail.documents);
      },
      error: (error: unknown) => this.error.set(toApiError(error).detail),
    });
  }

  protected approve(): void {
    const detail = this.detail();
    if (!detail) {
      return;
    }
    this.dialog
      .confirm({
        title: `Approve ${detail.professional.display_name}?`,
        message: 'Their profile and services become visible to customers immediately, and they are notified by email.',
        confirmLabel: 'Approve and publish',
      })
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.deciding.set('approve');
          return this.api.approve(detail.id).pipe(finalize(() => this.deciding.set(null)));
        }),
      )
      .subscribe({
        next: (updated) => {
          this.detail.set(updated);
          this.toast.success(`${detail.professional.display_name} is now verified.`);
        },
        error: (error: unknown) => this.toast.error(toApiError(error).detail),
      });
  }

  protected reject(): void {
    const detail = this.detail();
    if (!detail) {
      return;
    }
    this.dialog
      .open<string, { name: string }>(RejectDialogComponent, { name: detail.professional.display_name })
      .pipe(
        switchMap((reason) => {
          if (!reason) {
            return EMPTY;
          }
          this.deciding.set('reject');
          return this.api.reject(detail.id, reason).pipe(finalize(() => this.deciding.set(null)));
        }),
      )
      .subscribe({
        next: (updated) => {
          this.detail.set(updated);
          this.toast.info('Submission rejected. The professional has been told what to fix.');
        },
        error: (error: unknown) => this.toast.error(toApiError(error).detail),
      });
  }

  private loadDocuments(documents: AdminDocument[]): void {
    for (const doc of documents) {
      this.api.document(doc.url).subscribe({
        next: (blob) => {
          const objectUrl = URL.createObjectURL(blob);
          const loaded: LoadedDocument = {
            doc,
            objectUrl,
            // Blob URLs we created ourselves from an authenticated API response.
            safeUrl: this.sanitizer.bypassSecurityTrustResourceUrl(objectUrl),
            isPdf: doc.content_type === 'application/pdf',
          };
          this.documents.update((list) => [...list, loaded]);
        },
        error: () => this.documentError.set("Some documents couldn't be loaded. Refresh to try again."),
      });
    }
  }
}
