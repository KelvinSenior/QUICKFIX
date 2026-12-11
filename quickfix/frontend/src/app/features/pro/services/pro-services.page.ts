import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { DurationPipe, PricePipe } from '../../../shared/format/money';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { BadgeComponent } from '../../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { DialogService } from '../../../shared/ui/dialog/dialog.service';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconName } from '../../../shared/ui/icon/icons';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ProProfileStore } from '../data-access/pro-profile.store';
import { ProApi } from '../data-access/pro.api';
import { ProOffering } from '../data-access/pro.models';

@Component({
  selector: 'qf-pro-services-page',
  imports: [
    RouterLink,
    DurationPipe,
    PricePipe,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-services.page.html',
  styleUrl: './pro-services.page.scss',
})
export class ProServicesPage implements OnInit {
  private readonly api = inject(ProApi);
  private readonly store = inject(ProProfileStore);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly offerings = signal<ProOffering[] | null>(null);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.error.set(null);
    this.api.offerings().subscribe({
      next: (offerings) => this.offerings.set(offerings),
      error: (error: unknown) => this.error.set(toApiError(error).detail),
    });
  }

  protected icon(offering: ProOffering): IconName {
    return (offering.service.category.icon || 'wrench') as IconName;
  }

  protected remove(offering: ProOffering): void {
    this.dialog
      .confirm({
        title: `Delete “${offering.display_title}”?`,
        message: 'Customers will no longer be able to book this service. Its photos are deleted too.',
        confirmLabel: 'Delete service',
        tone: 'danger',
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.deleteOffering(offering.id)),
      )
      .subscribe({
        next: (result) => {
          this.toast.success(result?.detail ?? 'Service deleted.');
          this.load();
          this.store.load(true);
        },
        error: (error: unknown) => this.toast.error(toApiError(error).detail),
      });
  }
}
