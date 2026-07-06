const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_CHARS_REGEX = /^[\w.@-]+$/i;
const MIN_LENGTH = 3;
const MAX_LENGTH = 128;

export function isValidUserId(userId: string): boolean {
  const trimmed = userId.trim();
  if (trimmed.length < MIN_LENGTH || trimmed.length > MAX_LENGTH) return false;
  if (/^\d+$/.test(trimmed)) return false;
  if (UUID_REGEX.test(trimmed)) return false;
  if (/[<>]/.test(trimmed) || /javascript:/i.test(trimmed) || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return false;
  }
  return ALLOWED_CHARS_REGEX.test(trimmed);
}
