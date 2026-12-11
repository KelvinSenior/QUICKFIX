import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { VerificationStatus } from '../../../core/auth/auth.models';
import { BadgeComponent, BadgeTone } from '../../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ProProfileStore } from '../data-access/pro-profile.store';

export const VERIFICATION_COPY: Record<
  VerificationStatus,
  { label: string; tone: BadgeTone; text: string }
> = {
  draft: {
    label: 'Not submitted',
    tone: 'neutral',
    text: "Customers can't find or book you until our team has reviewed and approved your profile.",
  },
  submitted: {
    label: 'Awaiting review',
    tone: 'warning',
    text: "Our team is reviewing your details. We'll email you as soon as there's a decision.",
  },
  approved: {
    label: 'Verified',
    tone: 'success',
    text: 'Your profile is live. Customers can find and book you.',
  },
  rejected: {
    label: 'Changes needed',
    tone: 'danger',
    text: 'Your application was not approved yet. See the feedback, update your details and resubmit.',
  },
  suspended: {
    label: 'Suspended',
    tone: 'danger',
    text: 'Your profile is hidden from customers while your account is suspended.',
  },
};

interface Step {
  title: string;
  text: string;
  done: boolean;
  link: string;
  action: string;
}

/** Dashboard home: verification status and the onboarding checklist. */
@Component({
  selector: 'qf-pro-overview-page',
  imports: [RouterLink, BadgeComponent, ButtonComponent, IconComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-overview.page.html',
  styleUrl: './pro-overview.page.scss',
})
export class ProOverviewPage {
  protected readonly store = inject(ProProfileStore);

  protected readonly status = computed(() => {
    const status = this.store.status();
    return status ? VERIFICATION_COPY[status] : null;
  });

  protected readonly canSubmit = computed(() => {
    const status = this.store.status();
    return !!this.store.completion()?.can_submit && (status === 'draft' || status === 'rejected');
  });

  protected readonly steps = computed<Step[]>(() => {
    const c = this.store.completion();
    if (!c) {
      return [];
    }
    return [
      {
        title: 'Complete your profile',
        text: 'Photo, headline, a short bio and where you are based.',
        done: c.profile,
        link: '/pro/profile',
        action: 'Edit profile',
      },
      {
        title: 'Add your services and prices',
        text: 'Fixed, hourly or quote-based pricing for each service.',
        done: c.services,
        link: '/pro/services',
        action: 'Add services',
      },
      {
        title: 'Choose your service areas',
        text: 'The towns and neighbourhoods you travel to.',
        done: c.service_areas,
        link: '/pro/areas',
        action: 'Add areas',
      },
      {
        title: 'Submit for verification',
        text: 'Your ID and a photo of you holding it, reviewed by our team.',
        done: c.submitted,
        link: '/pro/verification',
        action: 'Verify',
      },
    ];
  });

  protected readonly progress = computed(() => {
    const steps = this.steps();
    return steps.length ? steps.filter((s) => s.done).length : 0;
  });
}
