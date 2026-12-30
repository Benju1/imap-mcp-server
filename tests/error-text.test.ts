import { describe, it, expect } from 'vitest';
import { describeError } from '../src/utils/error-text.js';

describe('describeError', () => {
  it('uses the message', () => expect(describeError(new Error('boom'))).toBe('boom'));
  it('adds imapflow fields and drops duplicates', () => {
    const e = Object.assign(new Error('Command failed'), { responseText: 'Quota exceeded', serverResponseCode: 'OVERQUOTA', code: 'Command failed' });
    expect(describeError(e)).toBe('Command failed / Quota exceeded / OVERQUOTA');
  });
  it('falls back to code, then to the constructor name', () => {
    expect(describeError(Object.assign(new Error(''), { code: 'ECONNRESET' }))).toBe('ECONNRESET');
    expect(describeError(new Error(''))).toBe('unknown error (Error without message)');
  });
  it('handles non-errors', () => {
    expect(describeError(undefined)).toBe('unknown error (nothing thrown)');
    expect(describeError('')).toBe('unknown error (empty string thrown)');
    expect(describeError('text')).toBe('text');
    expect(describeError(42)).toBe('42');
    expect(describeError({})).toBe('unknown error (Object without message)');
  });
});
