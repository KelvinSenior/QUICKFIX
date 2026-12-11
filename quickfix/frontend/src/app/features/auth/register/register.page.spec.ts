import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { makeSession } from '../../../../testing/auth-fixtures';
import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let el: HTMLElement;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function type(name: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(`input[formcontrolname=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  function fillBasics(): void {
    type('first_name', 'Kofi');
    type('last_name', 'Djan');
    type('email', 'kofi.djan@example.com');
    type('password', 'Sunny-Accra-2026');
  }

  async function submit(): Promise<void> {
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function create(as?: string): Promise<void> {
    fixture = TestBed.createComponent(RegisterPage);
    if (as) {
      fixture.componentRef.setInput('as', as);
    }
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('registers a customer without a phone number', async () => {
    await create();
    fillBasics();
    await submit();

    const request = http.expectOne('/api/v1/auth/register/customer/');
    expect(request.request.body).toEqual({
      first_name: 'Kofi',
      last_name: 'Djan',
      email: 'kofi.djan@example.com',
      password: 'Sunny-Accra-2026',
      phone_number: null,
    });
    request.flush(makeSession());
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('requires a phone number from professionals', async () => {
    await create('professional');
    fillBasics();
    await submit();

    expect(el.textContent).toContain('Phone number is required.');
    http.expectNone('/api/v1/auth/register/professional/');
  });

  it('registers a professional and opens the dashboard', async () => {
    await create();
    el.querySelectorAll<HTMLButtonElement>('[role=radio]')[1]!.click();
    await fixture.whenStable();
    fillBasics();
    type('phone_number', '024 400 0101');
    type('business_name', 'Djan Electricals');
    await submit();

    const request = http.expectOne('/api/v1/auth/register/professional/');
    expect(request.request.body.business_name).toBe('Djan Electricals');
    request.flush(makeSession({ role: 'professional' }));
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith('/pro');
  });

  it('shows server validation errors on the matching field', async () => {
    await create();
    fillBasics();
    await submit();

    http.expectOne('/api/v1/auth/register/customer/').flush(
      {
        code: 'validation_error',
        detail: 'An account with this email already exists.',
        errors: { email: ['An account with this email already exists.'] },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    const emailInput = el.querySelector('input[formcontrolname=email]')!;
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('An account with this email already exists.');
    expect(el.querySelector('qf-alert')).toBeNull(); // placed on the field, not repeated
  });
});
