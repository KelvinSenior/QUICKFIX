import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { PricingModel, formatDuration } from '../../../shared/format/money';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { HasUnsavedChanges } from '../../../shared/forms/unsaved-changes.guard';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { SpinnerComponent } from '../../../shared/ui/spinner/spinner.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CatalogApi } from '../../catalog/data-access/catalog.api';
import { CatalogService, PRICING_MODELS } from '../../catalog/data-access/catalog.models';
import { ProProfileStore } from '../data-access/pro-profile.store';
import { ProApi } from '../data-access/pro.api';
import { ProOffering } from '../data-access/pro.models';

const DURATIONS = [30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720];
const MAX_PHOTOS = 6;

interface ServiceGroup {
  category: string;
  services: CatalogService[];
}

/** Create (/pro/services/new) or edit (/pro/services/:id) one service listing. */
@Component({
  selector: 'qf-offering-editor-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    FORM_FIELD,
    AlertComponent,
    ButtonComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offering-editor.page.html',
  styleUrl: './offering-editor.page.scss',
})
export class OfferingEditorPage implements OnInit, HasUnsavedChanges {
  /** Route parameter; absent on /new. */
  readonly id = input<string>();

  private readonly api = inject(ProApi);
  private readonly catalog = inject(CatalogApi);
  private readonly store = inject(ProProfileStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pricingModels = PRICING_MODELS;
  protected readonly durations = DURATIONS.map((m) => ({ value: m, label: formatDuration(m) }));
  protected readonly maxPhotos = MAX_PHOTOS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    service_id: ['', Validators.required],
    title: ['', Validators.maxLength(120)],
    pricing_model: ['fixed' as PricingModel, Validators.required],
    price: ['', [Validators.required, Validators.min(1), Validators.max(100000)]],
    duration_minutes: [60, Validators.required],
    description: ['', Validators.maxLength(2000)],
    is_active: [true],
  });

  protected readonly offering = signal<ProOffering | null>(null);
  protected readonly groups = signal<ServiceGroup[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly photoBusy = signal(false);
  protected readonly photoError = signal<string | null>(null);

  protected readonly pricingModel = toSignal(this.form.controls.pricing_model.valueChanges, {
    initialValue: this.form.controls.pricing_model.value,
  });
  protected readonly isNew = computed(() => !this.id());

  ngOnInit(): void {
    const id = this.id();
    forkJoin({
      services: this.catalog.services(),
      offering: id ? this.api.offering(id) : of(null),
      existing: id ? of([]) : this.api.offerings(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ services, offering, existing }) => {
          const taken = new Set(existing.map((o) => o.service.id));
          this.groups.set(this.group(services.filter((s) => !taken.has(s.id))));
          if (offering) {
            this.adopt(offering);
          }
        },
        error: (error: unknown) => this.loadError.set(toApiError(error).detail),
      });

    // Quotes have no list price; the field and its validation only apply otherwise.
    this.form.controls.pricing_model.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((model) => {
        const price = this.form.controls.price;
        model === 'quote' ? price.disable() : price.enable();
      });

    // New listing: start from the catalogue's typical duration.
    this.form.controls.service_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((serviceId) => {
        const service = this.groups().flatMap((g) => g.services).find((s) => s.id === serviceId);
        if (service && this.isNew()) {
          this.form.controls.duration_minutes.setValue(service.default_duration_minutes);
        }
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const body = {
      title: value.title.trim(),
      description: value.description.trim(),
      pricing_model: value.pricing_model,
      price: value.pricing_model === 'quote' ? null : String(value.price),
      duration_minutes: Number(value.duration_minutes),
      is_active: value.is_active,
    };
    const current = this.offering();
    const request = current
      ? this.api.updateOffering(current.id, body)
      : this.api.createOffering({ ...body, service_id: value.service_id });

    this.saving.set(true);
    this.formError.set(null);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (saved) => {
        this.adopt(saved);
        this.store.load(true);
        if (current) {
          this.toast.success('Service updated.');
        } else {
          this.toast.success('Service added. Add photos of your work to stand out.');
          void this.router.navigate(['/pro/services', saved.id], { replaceUrl: true });
        }
      },
      error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
    });
  }

  protected addPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const current = this.offering();
    if (!file || !current) {
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.photoError.set('Choose a JPG, PNG or WebP photo of 5 MB or less.');
      return;
    }
    this.photoError.set(null);
    this.photoBusy.set(true);
    this.api
      .addOfferingPhoto(current.id, file)
      .pipe(finalize(() => this.photoBusy.set(false)))
      .subscribe({
        next: (photo) => this.offering.set({ ...current, photos: [...current.photos, photo] }),
        error: (error: unknown) => this.photoError.set(toApiError(error).detail),
      });
  }

  protected removePhoto(photoId: string): void {
    const current = this.offering();
    if (!current) {
      return;
    }
    this.api.deleteOfferingPhoto(current.id, photoId).subscribe({
      next: () =>
        this.offering.set({ ...current, photos: current.photos.filter((p) => p.id !== photoId) }),
      error: (error: unknown) => this.photoError.set(toApiError(error).detail),
    });
  }

  private adopt(offering: ProOffering): void {
    this.offering.set(offering);
    this.form.reset({
      service_id: offering.service.id,
      title: offering.title,
      pricing_model: offering.pricing_model,
      price: offering.price ?? '',
      duration_minutes: offering.duration_minutes,
      description: offering.description,
      is_active: offering.is_active,
    });
    this.form.controls.service_id.disable(); // a listing's service never changes
    offering.pricing_model === 'quote'
      ? this.form.controls.price.disable()
      : this.form.controls.price.enable();
  }

  private group(services: CatalogService[]): ServiceGroup[] {
    const groups = new Map<string, CatalogService[]>();
    for (const service of services) {
      const list = groups.get(service.category.name) ?? [];
      list.push(service);
      groups.set(service.category.name, list);
    }
    return [...groups].map(([category, list]) => ({ category, services: list }));
  }
}
