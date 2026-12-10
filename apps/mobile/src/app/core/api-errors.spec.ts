import { HttpErrorResponse } from '@angular/common/http';

import { errorMessages } from './api-errors';

describe('errorMessages', () => {
  it('passes on the API’s validation messages', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { message: ['attempts: A flash or onsight is done in one attempt.'] },
    });
    expect(errorMessages(error)).toEqual(['attempts: A flash or onsight is done in one attempt.']);
  });

  it('accepts a single message', () => {
    expect(errorMessages(new HttpErrorResponse({ status: 404, error: { message: 'Not Found' } }))).toEqual([
      'Not Found',
    ]);
  });

  it('explains when the server cannot be reached', () => {
    expect(errorMessages(new HttpErrorResponse({ status: 0 }))).toEqual([
      'Can’t reach the server. Check that it is running.',
    ]);
  });

  it('falls back to a general message', () => {
    expect(errorMessages(new Error('boom'))).toEqual(['Something went wrong. Please try again.']);
  });
});
