import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconName } from '../../../shared/ui/icon/icons';
import { AuthService } from '../../auth/auth.service';

interface NavItem {
  label: string;
  icon: IconName;
  link: string;
  exact: boolean;
}

/**
 * Mobile tab bar from the Figma reference. Items reflect what exists: "Bookings" joins
 * in Phase 5, when booking is built.
 */
@Component({
  selector: 'qf-bottom-nav',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="bottom-nav" aria-label="Primary">
      @for (item of items(); track item.link) {
        <a
          class="item"
          [routerLink]="item.link"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: item.exact }"
          #rla="routerLinkActive"
          [attr.aria-current]="rla.isActive ? 'page' : null"
        >
          <span class="icon"><qf-icon [name]="item.icon" [size]="22" /></span>
          <span class="label">{{ item.label }}</span>
        </a>
      }
    </nav>
  `,
  styleUrl: './bottom-nav.component.scss',
})
export class BottomNavComponent {
  private readonly auth = inject(AuthService);

  protected readonly items = computed<NavItem[]>(() => {
    const user = this.auth.user();
    const home: NavItem =
      user?.role === 'professional'
        ? { label: 'Dashboard', icon: 'dashboard', link: '/pro', exact: false }
        : user?.role === 'admin'
          ? { label: 'Admin', icon: 'shield-check', link: '/admin', exact: false }
          : { label: 'Home', icon: 'home', link: '/', exact: true };
    const account: NavItem = user
      ? { label: 'Account', icon: 'user', link: '/account', exact: false }
      : { label: 'Sign in', icon: 'user', link: '/auth/login', exact: false };
    const explore: NavItem = { label: 'Explore', icon: 'search', link: '/search', exact: false };
    return user?.role === 'professional' || user?.role === 'admin'
      ? [home, account]
      : [home, explore, account];
  });
}
