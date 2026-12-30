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

describe('describeError with AggregateError', () => {
  it('lists the texts of the inner errors', () => {
    const agg = new AggregateError([
      Object.assign(new Error('connect ETIMEDOUT 1.2.3.4:993'), { code: 'ETIMEDOUT' }),
      Object.assign(new Error('connect ENETUNREACH 2001:db8::1:993'), { code: 'ENETUNREACH' }),
    ]);
    expect(describeError(agg)).toContain('connect ETIMEDOUT 1.2.3.4:993');
    expect(describeError(agg)).toContain('connect ENETUNREACH 2001:db8::1:993');
  });
  it('falls back to code and address when inner messages are empty', () => {
    const agg = new AggregateError([Object.assign(new Error(''), { code: 'ETIMEDOUT', address: '1.2.3.4', port: 993 })]);
    expect(describeError(agg)).toContain('ETIMEDOUT 1.2.3.4 993');
  });
});
