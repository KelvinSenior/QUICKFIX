import { HttpErrorResponse } from '@angular/common/http';

import { toApiError } from './api';

describe('toApiError', () => {
  it('keeps the API error body for client errors', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { code: 'validation_error', detail: 'Bad email', errors: { email: ['Bad email'] } },
    });
    expect(toApiError(error)).toEqual({
      status: 400,
      code: 'validation_error',
      detail: 'Bad email',
      errors: { email: ['Bad email'] },
    });
  });

  it('explains network failures', () => {
    const result = toApiError(new HttpErrorResponse({ status: 0 }));
    expect(result.code).toBe('network_error');
    expect(result.detail).toContain('connection');
  });

  it('hides server internals behind a friendly message', () => {
    const result = toApiError(new HttpErrorResponse({ status: 500, error: '<html>Traceback</html>' }));
    expect(result.code).toBe('server_error');
    expect(result.detail).not.toContain('Traceback');
  });

  it('explains rate limiting', () => {
    expect(toApiError(new HttpErrorResponse({ status: 429 })).code).toBe('throttled');
  });
});
