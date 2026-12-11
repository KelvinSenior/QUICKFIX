import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconName } from '../../../shared/ui/icon/icons';
import { ProProfileStore } from '../data-access/pro-profile.store';

interface Section {
  label: string;
  link: string;
  icon: IconName;
  exact: boolean;
  done: boolean | null;
}

/** Professional dashboard frame: section navigation beside (desktop) or above (mobile). */
@Component({
  selector: 'qf-pro-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-layout.component.html',
  styleUrl: './pro-layout.component.scss',
})
export class ProLayoutComponent implements OnInit {
  protected readonly store = inject(ProProfileStore);

  protected readonly sections = computed<Section[]>(() => {
    const c = this.store.completion();
    return [
      { label: 'Overview', link: '/pro', icon: 'dashboard', exact: true, done: null },
      { label: 'Profile', link: '/pro/profile', icon: 'user', exact: false, done: c?.profile ?? null },
      { label: 'Services & prices', link: '/pro/services', icon: 'wrench', exact: false, done: c?.services ?? null },
      { label: 'Service areas', link: '/pro/areas', icon: 'map-pin', exact: false, done: c?.service_areas ?? null },
      {
        label: 'Verification',
        link: '/pro/verification',
        icon: 'shield-check',
        exact: false,
        done: this.store.status() === 'approved' ? true : c ? false : null,
      },
    ];
  });

  ngOnInit(): void {
    this.store.load();
  }
}
