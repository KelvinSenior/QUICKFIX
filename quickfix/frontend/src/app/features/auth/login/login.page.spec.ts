import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { makeSession } from '../../../../testing/auth-fixtures';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let el: HTMLElement;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  async function submit(): Promise<void> {
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoginPage);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('shows field errors and sends nothing when the form is empty', async () => {
    await submit();

    expect(el.textContent).toContain('Email address is required.');
    expect(el.textContent).toContain('Password is required.');
    expect(el.querySelector('input[type=email]')!.getAttribute('aria-invalid')).toBe('true');
    http.expectNone('/api/v1/auth/login/');
  });

  it('signs in and returns to the requested page', async () => {
    fixture.componentRef.setInput('returnUrl', '/account');
    type('input[type=email]', 'ama.owusu@example.com');
    type('input[formcontrolname=password]', 'Sunny-Accra-2026');
    await submit();

    const request = http.expectOne('/api/v1/auth/login/');
    expect(request.request.body).toEqual({
      email: 'ama.owusu@example.com',
      password: 'Sunny-Accra-2026',
    });
    request.flush(makeSession());
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith('/account');
  });

  it('ignores off-site return URLs', async () => {
    fixture.componentRef.setInput('returnUrl', 'https://evil.example.com');
    type('input[type=email]', 'ama.owusu@example.com');
    type('input[formcontrolname=password]', 'Sunny-Accra-2026');
    await submit();
    http.expectOne('/api/v1/auth/login/').flush(makeSession({ role: 'professional' }));
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith('/pro');
  });

  it('shows the server message when credentials are wrong', async () => {
    type('input[type=email]', 'ama.owusu@example.com');
    type('input[formcontrolname=password]', 'wrong-password');
    await submit();

    http
      .expectOne('/api/v1/auth/login/')
      .flush(
        { code: 'invalid_credentials', detail: 'Incorrect email or password.' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await fixture.whenStable();

    expect(el.querySelector('qf-alert[role=alert]')?.textContent).toContain(
      'Incorrect email or password.',
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
