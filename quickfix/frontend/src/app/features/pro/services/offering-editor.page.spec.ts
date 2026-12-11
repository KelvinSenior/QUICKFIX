import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { makeOffering } from '../../../../testing/pro-fixtures';
import { OfferingEditorPage } from './offering-editor.page';

const CATALOGUE = [
  makeOffering().service,
  {
    ...makeOffering().service,
    id: 'svc-2',
    name: 'Wiring and rewiring',
    slug: 'wiring-and-rewiring',
    default_duration_minutes: 240,
  },
];

describe('OfferingEditorPage', () => {
  let fixture: ComponentFixture<OfferingEditorPage>;
  let el: HTMLElement;
  let http: HttpTestingController;

  async function create(id?: string): Promise<void> {
    fixture = TestBed.createComponent(OfferingEditorPage);
    if (id) {
      fixture.componentRef.setInput('id', id);
    }
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/services/').flush(CATALOGUE);
    if (id) {
      http.expectOne(`/api/v1/pro/offerings/${id}/`).flush(makeOffering({ id }));
    } else {
      // svc-1 is already offered, so it must not be offered again.
      http.expectOne('/api/v1/pro/offerings/').flush([makeOffering()]);
    }
    await fixture.whenStable();
  }

  function select(name: string, value: string): void {
    const element = el.querySelector<HTMLSelectElement>(`select[formcontrolname=${name}]`)!;
    element.value = [...element.options].find((o) => o.textContent?.includes(value) || o.value.endsWith(value))!.value;
    element.dispatchEvent(new Event('change'));
  }

  async function submit(): Promise<void> {
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OfferingEditorPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('only offers services the professional does not already list', async () => {
    await create();
    const options = [...el.querySelectorAll('select[formcontrolname=service_id] option')].map((o) => o.textContent?.trim());
    expect(options).toContain('Wiring and rewiring');
    expect(options).not.toContain('Socket and switch installation');
  });

  it('creates a quote-priced listing without a price', async () => {
    await create();
    select('service_id', 'Wiring and rewiring');
    const quote = [...el.querySelectorAll('.qf-segmented label')].find((l) => l.textContent?.includes('Quote'))!;
    quote.querySelector('input')!.click();
    await fixture.whenStable();

    expect(el.querySelector('input[formcontrolname=price]')).toBeNull();
    await submit();

    const request = http.expectOne('/api/v1/pro/offerings/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      service_id: 'svc-2',
      pricing_model: 'quote',
      price: null,
      duration_minutes: 240, // the catalogue's typical duration
    });
    request.flush(makeOffering({ id: 'new-1', pricing_model: 'quote', price: null }));
    // Saving refreshes the onboarding checklist.
    http.expectOne('/api/v1/pro/profile/').flush({});
  });

  it('requires a price for fixed and hourly listings', async () => {
    await create();
    select('service_id', 'Wiring and rewiring');
    await submit();

    expect(el.textContent).toContain('Price is required.');
    http.expectNone('/api/v1/pro/offerings/');
  });

  it('edits an existing listing without changing its service', async () => {
    await create('off-1');
    expect(el.querySelector<HTMLSelectElement>('select[formcontrolname=service_id]')!.disabled).toBe(true);

    const price = el.querySelector<HTMLInputElement>('input[formcontrolname=price]')!;
    price.value = '175';
    price.dispatchEvent(new Event('input'));
    await submit();

    const request = http.expectOne('/api/v1/pro/offerings/off-1/');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body.price).toBe('175');
    expect(request.request.body.service_id).toBeUndefined();
    request.flush(makeOffering({ price: '175.00' }));
    http.expectOne('/api/v1/pro/profile/').flush({});
  });
});
