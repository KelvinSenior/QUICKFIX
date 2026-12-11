import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { REGIONS } from '../../../core/locations/regions';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { HasUnsavedChanges } from '../../../shared/forms/unsaved-changes.guard';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { AvatarComponent } from '../../../shared/ui/avatar/avatar.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SpinnerComponent } from '../../../shared/ui/spinner/spinner.component';
import { TagInputComponent } from '../../../shared/ui/tag-input/tag-input.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ProProfileStore } from '../data-access/pro-profile.store';
import { ProProfile } from '../data-access/pro.models';

export const MIN_BIO_LENGTH = 40;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'qf-pro-profile-page',
  imports: [
    ReactiveFormsModule,
    FORM_FIELD,
    AlertComponent,
    AvatarComponent,
    ButtonComponent,
    PageHeaderComponent,
    SpinnerComponent,
    TagInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-profile.page.html',
  styleUrl: './pro-profile.page.scss',
})
export class ProProfilePage implements HasUnsavedChanges {
  protected readonly store = inject(ProProfileStore);
  private readonly toast = inject(ToastService);

  protected readonly regions = REGIONS;
  protected readonly minBio = MIN_BIO_LENGTH;
  protected readonly form = inject(NonNullableFormBuilder).group({
    display_name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    business_name: ['', Validators.maxLength(160)],
    headline: ['', [Validators.required, Validators.maxLength(120)]],
    bio: ['', [Validators.required, Validators.minLength(MIN_BIO_LENGTH), Validators.maxLength(2000)]],
    years_experience: [0, [Validators.required, Validators.min(0), Validators.max(70)]],
    skills: [[] as string[]],
    base_locality: ['', [Validators.required, Validators.maxLength(120)]],
    base_region: ['', Validators.required],
    is_accepting_bookings: [true],
  });
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly photoBusy = signal(false);
  protected readonly photoError = signal<string | null>(null);
  protected readonly bioLength = signal(0);
  private loadedFor: string | null = null;

  constructor() {
    effect(() => {
      const profile = this.store.profile();
      // Fill the form once per profile; later store updates (e.g. a new photo) must not
      // overwrite what the person is typing.
      if (profile && this.loadedFor !== profile.id) {
        this.loadedFor = profile.id;
        this.fill(profile);
      }
    });
    this.form.controls.bio.valueChanges.subscribe((bio) => this.bioLength.set(bio.trim().length));
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    const value = this.form.getRawValue();
    this.store
      .update({ ...value, base_region: value.base_region as ProProfile['base_region'] })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (profile) => {
          this.fill(profile);
          this.toast.success('Your profile has been saved.');
        },
        error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
      });
  }

  protected pickPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!PHOTO_TYPES.includes(file.type)) {
      this.photoError.set('Choose a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.photoError.set('Photos must be 5 MB or smaller.');
      return;
    }
    this.photoError.set(null);
    this.photoBusy.set(true);
    this.store
      .uploadPhoto(file)
      .pipe(finalize(() => this.photoBusy.set(false)))
      .subscribe({
        next: () => this.toast.success('Profile photo updated.'),
        error: (error: unknown) => this.photoError.set(toApiError(error).detail),
      });
  }

  protected removePhoto(): void {
    this.photoBusy.set(true);
    this.store
      .removePhoto()
      .pipe(finalize(() => this.photoBusy.set(false)))
      .subscribe({ error: (error: unknown) => this.photoError.set(toApiError(error).detail) });
  }

  private fill(profile: ProProfile): void {
    this.form.reset({
      display_name: profile.display_name,
      business_name: profile.business_name,
      headline: profile.headline,
      bio: profile.bio,
      years_experience: profile.years_experience,
      skills: profile.skills,
      base_locality: profile.base_locality,
      base_region: profile.base_region,
      is_accepting_bookings: profile.is_accepting_bookings,
    });
    this.bioLength.set(profile.bio.trim().length);
  }
}
