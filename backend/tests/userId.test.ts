import { describe, it, expect } from 'vitest';
import { isValidUserId } from '../src/validation/userId.js';

describe('isValidUserId', () => {
  it('accepts names and emails', () => {
    expect(isValidUserId('patrick')).toBe(true);
    expect(isValidUserId('user@email.com')).toBe(true);
    expect(isValidUserId('api-user-1')).toBe(true);
    expect(isValidUserId('user123')).toBe(true);
  });

  it('rejects identifiers shorter than 3 characters', () => {
    expect(isValidUserId('a')).toBe(false);
    expect(isValidUserId('ab')).toBe(false);
    expect(isValidUserId('abc')).toBe(true);
  });

  it('rejects empty and whitespace-only values', () => {
    expect(isValidUserId('')).toBe(false);
    expect(isValidUserId('   ')).toBe(false);
  });

  it('rejects numbers-only identifiers', () => {
    expect(isValidUserId('111')).toBe(false);
    expect(isValidUserId('0')).toBe(false);
    expect(isValidUserId('1234567890')).toBe(false);
  });

  it('rejects UUIDs', () => {
    expect(isValidUserId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
    expect(isValidUserId('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(false);
  });

  it('rejects script-like and unsafe input', () => {
    expect(isValidUserId('<script>alert(1)</script>')).toBe(false);
    expect(isValidUserId('javascript:alert(1)')).toBe(false);
    expect(isValidUserId('user<script>')).toBe(false);
  });

  it('rejects disallowed characters', () => {
    expect(isValidUserId('user name')).toBe(false);
    expect(isValidUserId('user;drop')).toBe(false);
    expect(isValidUserId('user/path')).toBe(false);
  });
});
