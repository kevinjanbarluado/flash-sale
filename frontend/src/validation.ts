const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_CHARS_REGEX = /^[\w.@-]+$/i;
const MIN_LENGTH = 3;
const MAX_LENGTH = 128;

export type UserIdValidationError =
  | 'empty'
  | 'too_short'
  | 'numbers_only'
  | 'uuid'
  | 'invalid_characters'
  | 'too_long';

export function validateUserId(userId: string): UserIdValidationError | null {
  const trimmed = userId.trim();
  if (!trimmed) return 'empty';
  if (trimmed.length < MIN_LENGTH) return 'too_short';
  if (trimmed.length > MAX_LENGTH) return 'too_long';
  if (/^\d+$/.test(trimmed)) return 'numbers_only';
  if (UUID_REGEX.test(trimmed)) return 'uuid';
  if (/[<>]/.test(trimmed) || /javascript:/i.test(trimmed) || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return 'invalid_characters';
  }
  if (!ALLOWED_CHARS_REGEX.test(trimmed)) return 'invalid_characters';
  return null;
}

export function userIdValidationMessage(error: UserIdValidationError): string {
  switch (error) {
    case 'empty':
      return 'Please enter a user identifier.';
    case 'too_short':
      return 'Use at least 3 characters (e.g. a name or email).';
    case 'numbers_only':
      return 'Use a name or email — numbers only are not allowed.';
    case 'uuid':
      return 'UUIDs are not accepted as identifiers.';
    case 'invalid_characters':
      return 'Identifier contains invalid characters.';
    case 'too_long':
      return 'Identifier must be 128 characters or fewer.';
  }
}
