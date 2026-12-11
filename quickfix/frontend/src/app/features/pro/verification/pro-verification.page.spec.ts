import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { makeSession } from '../../../../testing/auth-fixtures';
import { makeProProfile } from '../../../../testing/pro-fixtures';
import { AuthService } from '../../../core/auth/auth.service';
import { ProProfile } from '../data-access/pro.models';
import { ProVerificationPage } from './pro-verification.page';

const READY = { profile: true, services: true, service_areas: true, submitted: false, can_submit: true };

describe('ProVerificationPage', () => {
  let fixture: ComponentFixture<ProVerificationPage>;
  let el: HTMLElement;
  let http: HttpTestingController;

  async function render(profile: Partial<ProProfile>, latest: object | null = null): Promise<void> {
    TestBed.inject(AuthService).login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne('/api/v1/auth/login/').flush(makeSession({ role: 'professional' }));

    fixture = TestBed.createComponent(ProVerificationPage);
    el = fixture.nativeElement;
    fixture.detectChanges();
    // The dashboard layout normally loads the profile; do it here.
    fixture.componentInstance['store'].load();
    http.expectOne('/api/v1/pro/profile/').flush(makeProProfile(profile));
    http.expectOne('/api/v1/pro/verification/').flush(latest);
    await fixture.whenStable();
  }

  function pickFile(label: string, file: File): void {
    const field = [...el.querySelectorAll('qf-file-field')].find((f) => f.textContent?.includes(label))!;
    const input = field.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProVerificationPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the missing steps before allowing submission', async () => {
    await render({ completion: { ...READY, services: false, can_submit: false } });
    expect(el.textContent).toContain('Finish setting up first');
    expect(el.textContent).toContain('Add at least one service');
    expect(el.querySelector('form')).toBeNull();
  });

  it('shows the reviewer feedback after a rejection', async () => {
    await render(
      { verification_status: 'rejected', completion: READY },
      { status: 'rejected', rejection_reason: 'The ID photo is blurry.', documents: [] },
    );
    expect(el.textContent).toContain('The ID photo is blurry.');
    expect(el.querySelector('form')).not.toBeNull();
  });

  it('requires the ID front and the selfie', async () => {
    await render({ completion: READY });
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(el.textContent).toContain('This document is required.');
    http.expectNone('/api/v1/pro/verification/');
  });

  it('uploads the documents as multipart form data', async () => {
    await render({ completion: READY });
    const number = el.querySelector<HTMLInputElement>('input[formcontrolname=id_number]')!;
    number.value = 'gha-123456789-0';
    number.dispatchEvent(new Event('input'));
    pickFile('Front of the document', new File(['%PDF-'], 'card.pdf', { type: 'application/pdf' }));
    pickFile('holding the document', new File(['x'], 'me.jpg', { type: 'image/jpeg' }));
    await fixture.whenStable();

    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    const request = http.expectOne((r) => r.url === '/api/v1/pro/verification/' && r.method === 'POST');
    const body = request.request.body as FormData;
    expect(body.get('id_type')).toBe('ghana_card');
    expect(body.get('id_number')).toBe('GHA-123456789-0');
    expect((body.get('id_front') as File).name).toBe('card.pdf');
    expect((body.get('selfie') as File).name).toBe('me.jpg');
    expect(body.has('id_back')).toBe(false);
    request.flush({ status: 'pending', documents: [] });
    http.expectOne('/api/v1/pro/profile/').flush(makeProProfile({ verification_status: 'submitted', completion: READY }));
    await fixture.whenStable();

    expect(el.textContent).toContain('Your details are being reviewed');
  });

  it('rejects files of the wrong type before uploading', async () => {
    await render({ completion: READY });
    pickFile('Front of the document', new File(['x'], 'card.exe', { type: 'application/x-msdownload' }));
    await fixture.whenStable();
    expect(el.textContent).toContain('Choose a JPG, PNG, WebP or PDF file.');
  });
});
