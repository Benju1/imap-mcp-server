import { describe, it, expect, vi } from 'vitest';
import { ImapService } from '../src/services/imap-service.js';

function serviceWithAppend(append: (...a: any[]) => Promise<any>) {
  const svc = new ImapService();
  (svc as any).ensureConnected = vi.fn().mockResolvedValue({ append, authenticated: true, usable: false });
  return svc;
}

describe('ImapService.appendMessageWithUid', () => {
  it('returns uid and uidValidity (BigInt as number) when imapflow reports them', async () => {
    const svc = serviceWithAppend(async () => ({ destination: 'Drafts', uid: 42, uidValidity: 7n }));
    expect(await svc.appendMessageWithUid('a', 'Drafts', 'x', ['\\Draft'])).toEqual({ uid: 42, uidValidity: 7 });
  });

  it('returns an empty object when imapflow reports no uid', async () => {
    const svc = serviceWithAppend(async () => ({ destination: 'Drafts' }));
    expect(await svc.appendMessageWithUid('a', 'Drafts', 'x')).toEqual({ uid: undefined, uidValidity: undefined });
  });

  it('throws with a reason when imapflow returns false instead of throwing (preconditions not met, connection gone)', async () => {
    const svc = serviceWithAppend(async () => false);
    await expect(svc.appendMessageWithUid('a', 'Drafts', 'x')).rejects.toThrow(
      'APPEND to "Drafts" was not performed: imapflow returned no result (connection usable: false, authenticated: true), nothing was stored');
  });

  it('throws the original error when the append fails', async () => {
    const svc = serviceWithAppend(async () => { throw new Error('boom'); });
    await expect(svc.appendMessageWithUid('a', 'Drafts', 'x')).rejects.toThrow('boom');
  });

  it('appendMessage keeps returning a boolean', async () => {
    expect(await serviceWithAppend(async () => ({ uid: 1 })).appendMessage('a', 'F', 'x')).toBe(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await serviceWithAppend(async () => { throw new Error('x'); }).appendMessage('a', 'F', 'x')).toBe(false);
  });
});
