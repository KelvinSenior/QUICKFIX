import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { IconName } from '../../shared/ui/icon/icons';

interface Trade {
  icon: IconName;
  name: string;
}

interface Step {
  icon: IconName;
  title: string;
  text: string;
}

/**
 * Landing page. Phase 3 replaces the static trade list with live categories, search
 * and featured professionals from the API.
 */
@Component({
  selector: 'qf-home-page',
  imports: [RouterLink, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  protected readonly auth = inject(AuthService);

  protected readonly trades: Trade[] = [
    { icon: 'zap', name: 'Electrical' },
    { icon: 'droplets', name: 'Plumbing' },
    { icon: 'hammer', name: 'Carpentry' },
    { icon: 'paint-roller', name: 'Painting' },
    { icon: 'car', name: 'Auto mechanics' },
    { icon: 'sparkles', name: 'Cleaning' },
    { icon: 'air-vent', name: 'AC & cooling' },
    { icon: 'washing-machine', name: 'Appliance repair' },
    { icon: 'wrench', name: 'Handyman' },
  ];

  protected readonly steps: Step[] = [
    {
      icon: 'search',
      title: 'Find the right professional',
      text: 'Compare verified professionals by service, location, rating and price.',
    },
    {
      icon: 'calendar',
      title: 'Book a time that suits you',
      text: 'Pick an open slot, describe the job and add photos so they arrive prepared.',
    },
    {
      icon: 'shield-check',
      title: 'Get it fixed with confidence',
      text: 'Follow your booking from confirmation to completion, then rate the work.',
    },
  ];
}
