import { ChangeDetectionStrategy, Component, OnInit, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { REGIONS, Region } from '../../../core/locations/regions';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ProProfileStore } from '../data-access/pro-profile.store';
import { ProApi } from '../data-access/pro.api';
import { ServiceArea } from '../data-access/pro.models';

const MAX_AREAS = 10;

@Component({
  selector: 'qf-pro-areas-page',
  imports: [
    ReactiveFormsModule,
    FORM_FIELD,
    AlertComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-areas.page.html',
  styleUrl: './pro-areas.page.scss',
})
export class ProAreasPage implements OnInit {
  private readonly api = inject(ProApi);
  private readonly store = inject(ProProfileStore);
  private readonly toast = inject(ToastService);

  protected readonly regions = REGIONS;
  protected readonly radii = [3, 5, 10, 15, 20, 30, 50];
  protected readonly maxAreas = MAX_AREAS;
  protected readonly areas = signal<ServiceArea[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly adding = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    locality: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    region: ['', Validators.required],
    radius_km: [10, Validators.required],
  });

  constructor() {
    // Default the region to where the professional is based, once the profile has loaded
    // (it may arrive after this page on a full reload), unless they already picked one.
    effect(() => {
      const base = this.store.profile()?.base_region;
      const region = this.form.controls.region;
      if (base && !region.value && region.pristine) {
        region.setValue(base);
      }
    });
  }

  ngOnInit(): void {
    this.api.serviceAreas().subscribe({
      next: (areas) => this.areas.set(areas),
      error: (error: unknown) => this.loadError.set(toApiError(error).detail),
    });
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.adding.set(true);
    this.formError.set(null);
    this.api
      .addServiceArea({ ...value, region: value.region as Region, radius_km: Number(value.radius_km) })
      .pipe(finalize(() => this.adding.set(false)))
      .subscribe({
        next: (area) => {
          this.areas.update((list) => [...(list ?? []), area]);
          this.form.controls.locality.reset();
          this.toast.success(`${area.locality} added.`);
          this.store.load(true);
        },
        error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
      });
  }

  protected remove(area: ServiceArea): void {
    this.api.deleteServiceArea(area.id).subscribe({
      next: () => {
        this.areas.update((list) => (list ?? []).filter((a) => a.id !== area.id));
        this.toast.info(`${area.locality} removed.`);
        this.store.load(true);
      },
      error: (error: unknown) => this.toast.error(toApiError(error).detail),
    });
  }
}
