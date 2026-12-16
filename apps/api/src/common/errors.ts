import { BadRequestException } from '@nestjs/common';

/** Same shape as the validation pipe's errors: `{ message: ["field: problem"] }`. */
export function badRequest(
  field: string,
  message: string,
): BadRequestException {
  return new BadRequestException([`${field}: ${message}`]);
}

/** MongoDB refused a write because a unique index already has that value. */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

/** Text to search for literally inside a MongoDB regular expression. */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
