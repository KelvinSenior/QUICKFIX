import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { VerificationStatus } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { BadgeComponent, BadgeTone } from '../../../shared/ui/badge/badge.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const STATUS: Record<VerificationStatus, { label: string; tone: BadgeTone; text: string }> = {
  draft: {
    label: 'Not submitted',
    tone: 'neutral',
    text: "Customers can't find or book you until our team has reviewed and approved your profile.",
  },
  submitted: {
    label: 'Awaiting review',
    tone: 'warning',
    text: "Our team is reviewing your details. We'll let you know as soon as there's a decision.",
  },
  approved: {
    label: 'Verified',
    tone: 'success',
    text: 'Your profile is live. Customers can find and book you.',
  },
  rejected: {
    label: 'Not approved',
    tone: 'danger',
    text: 'Your application was not approved. Review the feedback, update your details and resubmit.',
  },
  suspended: {
    label: 'Suspended',
    tone: 'danger',
    text: 'Your profile is hidden from customers while your account is suspended.',
  },
};

interface ChecklistItem {
  title: string;
  text: string;
  done: boolean;
}

/** Professional dashboard home. Grows into the full dashboard in Phase 4. */
@Component({
  selector: 'qf-pro-overview-page',
  imports: [BadgeComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-overview.page.html',
  styleUrl: './pro-overview.page.scss',
})
export class ProOverviewPage {
  private readonly auth = inject(AuthService);

  protected readonly user = computed(() => this.auth.user()!);
  protected readonly status = computed(() => {
    const status = this.user().professional?.verification_status ?? 'draft';
    return STATUS[status];
  });

  protected readonly checklist = computed<ChecklistItem[]>(() => {
    const status = this.user().professional?.verification_status ?? 'draft';
    return [
      { title: 'Create your account', text: 'Your sign-in details and contact number.', done: true },
      { title: 'Complete your profile', text: 'Photo, bio, experience and the areas you cover.', done: false },
      { title: 'Add your services and prices', text: 'Fixed, hourly or quote-based pricing.', done: false },
      { title: 'Set your working hours', text: 'When customers can book you.', done: false },
      {
        title: 'Submit for verification',
        text: 'Your Ghana Card or other ID, reviewed by our team.',
        done: status !== 'draft',
      },
    ];
  });
}
