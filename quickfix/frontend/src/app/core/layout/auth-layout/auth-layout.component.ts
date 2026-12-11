import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconName } from '../../../shared/ui/icon/icons';
import { LogoComponent } from '../../../shared/ui/logo/logo.component';

interface BrandPoint {
  icon: IconName;
  title: string;
  text: string;
}

/** Split layout for sign-in flows: brand panel (desktop) beside the form. */
@Component({
  selector: 'qf-auth-layout',
  imports: [RouterOutlet, IconComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  protected readonly promises: BrandPoint[] = [
    {
      icon: 'badge-check',
      title: 'Verified professionals',
      text: 'Every professional is reviewed by our team before they can take bookings.',
    },
    {
      icon: 'wallet',
      title: 'Clear prices in GH₵',
      text: 'Fixed, hourly or quoted: you see how a job is priced before you book.',
    },
    {
      icon: 'calendar',
      title: 'Book around your day',
      text: 'Choose a time that suits you from each professional’s real availability.',
    },
  ];
}
