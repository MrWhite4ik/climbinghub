import { HttpErrorResponse } from '@angular/common/http';

import { TEXTS } from '../texts';

/** Messages to show for a failed API call: the API's own, or a general one. */
export function errorMessages(error: unknown): string[] {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return [TEXTS.errors.offline];
    const message: unknown = (error.error as { message?: unknown } | null)?.message;
    if (Array.isArray(message) && message.every((m) => typeof m === 'string')) return message;
    if (typeof message === 'string') return [message];
  }
  return [TEXTS.errors.unknown];
}
