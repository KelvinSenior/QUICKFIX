import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/api/api';
import { Page } from '../../../core/api/pagination';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { AvatarComponent } from '../../../shared/ui/avatar/avatar.component';
import { BadgeComponent, BadgeTone } from '../../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { SubmissionStatus } from '../../pro/data-access/pro.models';
import { AdminApi } from '../data-access/admin.api';
import { AdminVerification } from '../data-access/admin.models';

export const SUBMISSION_TONE: Record<SubmissionStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const TABS: { status: SubmissionStatus; label: string }[] = [
  { status: 'pending', label: 'Awaiting review' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Rejected' },
];

@Component({
  selector: 'qf-verification-list-page',
  imports: [
    DatePipe,
    RouterLink,
    AlertComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verification-list.page.html',
  styleUrl: './verification-list.page.scss',
})
export class VerificationListPage {
  /** Query parameters. */
  readonly status = input<string>();
  readonly page = input<string>();

  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  protected readonly tabs = TABS;
  protected readonly tone = SUBMISSION_TONE;
  protected readonly current = computed<SubmissionStatus>(() => {
    const status = this.status();
    return TABS.some((t) => t.status === status) ? (status as SubmissionStatus) : 'pending';
  });
  protected readonly pageNumber = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly result = signal<Page<AdminVerification> | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => this.load(this.current(), this.pageNumber()));
  }

  protected goTo(page: number): void {
    void this.router.navigate([], { queryParams: { status: this.current(), page }, queryParamsHandling: 'merge' });
  }

  private load(status: SubmissionStatus, page: number): void {
    this.result.set(null);
    this.error.set(null);
    this.api.verifications(status, page).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => this.error.set(toApiError(error).detail),
    });
  }
}
