import { describe, it, expect, vi, beforeEach } from 'vitest';
import { emailTools } from '../src/tools/email-tools.js';
import { SmtpService } from '../src/services/smtp-service.js';

let saveDraftHandler: Function;

const mockServer = {
  registerTool: vi.fn((name: string, _schema: any, handler: Function) => {
    if (name === 'imap_save_draft') saveDraftHandler = handler;
  }),
};

const mockImapService = {
  findDraftsFolder: vi.fn(),
  appendMessageWithUid: vi.fn(),
};

const mockAccountManager = {
  resolveAccountId: (id: string) => id,
  getAccount: vi.fn(),
};

// Real composer: the Message-ID in the response must be the one in the message that is appended.
const smtpService = new SmtpService();

const args = { accountId: 'acc1', to: 'a@example.org', subject: 'Betreff', html: '<p>Hallo</p>' };

describe('imap_save_draft identifies the saved draft', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAccountManager.getAccount.mockResolvedValue({ email: 'me@example.org', user: 'me' });
    mockImapService.findDraftsFolder.mockResolvedValue('Drafts');
    mockImapService.appendMessageWithUid.mockResolvedValue({ uid: 42, uidValidity: 7 });
    emailTools(mockServer as any, mockImapService as any, mockAccountManager as any, smtpService as any);
  });

  const parse = (r: any) => JSON.parse(r.content[0].text);
  const appendedRaw = () => (mockImapService.appendMessageWithUid.mock.calls[0][2] as Buffer).toString('utf8');

  it('uses the caller Message-ID and reports it with folder, uid and uidValidity', async () => {
    const out = parse(await saveDraftHandler({ ...args, messageId: 'jona-entwurf-1@jona.at' }));
    expect(out).toMatchObject({ success: true, folder: 'Drafts', messageId: '<jona-entwurf-1@jona.at>', uid: 42, uidValidity: 7 });
    expect(appendedRaw()).toMatch(/^Message-ID: <jona-entwurf-1@jona\.at>\r?$/im);
  });

  it('keeps angle brackets the caller already gave', async () => {
    const out = parse(await saveDraftHandler({ ...args, messageId: '<x-2@jona.at>' }));
    expect(out.messageId).toBe('<x-2@jona.at>');
    expect(appendedRaw()).toMatch(/^Message-ID: <x-2@jona\.at>\r?$/im);
  });

  it('reports the generated Message-ID when none was given', async () => {
    const out = parse(await saveDraftHandler(args));
    expect(out.messageId).toMatch(/^<[^<>\s]+>$/);
    expect(appendedRaw()).toContain(`Message-ID: ${out.messageId}`);
  });

  it('omits uid and uidValidity when the server does not report them (no UIDPLUS)', async () => {
    mockImapService.appendMessageWithUid.mockResolvedValueOnce({});
    const out = parse(await saveDraftHandler({ ...args, messageId: 'y-3@jona.at' }));
    expect(out.success).toBe(true);
    expect(out).not.toHaveProperty('uid');
    expect(out).not.toHaveProperty('uidValidity');
    expect(out.messageId).toBe('<y-3@jona.at>');
  });

  it('keeps the existing fields', async () => {
    const out = parse(await saveDraftHandler(args));
    expect(out.success).toBe(true);
    expect(out.folder).toBe('Drafts');
    expect(out.message).toBe('Draft saved to "Drafts"');
  });

  it('passes the reason of a failed append on, with the phase', async () => {
    mockImapService.appendMessageWithUid.mockRejectedValueOnce(Object.assign(new Error('Command failed'), { responseText: 'Quota exceeded' }));
    await expect(saveDraftHandler(args)).rejects.toThrow('imap_save_draft failed while appending to "Drafts": Command failed / Quota exceeded');
  });

  it('never throws an error without text: empty message, code, plain object, nothing', async () => {
    const empty = Object.assign(new Error(''), { code: 'ETIMEOUT' });
    mockImapService.appendMessageWithUid.mockRejectedValueOnce(empty);
    await expect(saveDraftHandler(args)).rejects.toThrow('while appending to "Drafts": ETIMEOUT');
    mockImapService.appendMessageWithUid.mockRejectedValueOnce(new Error(''));
    await expect(saveDraftHandler(args)).rejects.toThrow('while appending to "Drafts": unknown error (Error without message)');
    mockImapService.findDraftsFolder.mockRejectedValueOnce(undefined);
    await expect(saveDraftHandler(args)).rejects.toThrow('while finding the Drafts folder: unknown error (nothing thrown)');
  });

  it('names the phase when the account is missing or the folder is not found', async () => {
    mockAccountManager.getAccount.mockResolvedValueOnce(undefined);
    await expect(saveDraftHandler(args)).rejects.toThrow('while resolving the account: Account acc1 not found');
    mockImapService.findDraftsFolder.mockResolvedValueOnce(undefined);
    await expect(saveDraftHandler(args)).rejects.toThrow('while finding the Drafts folder: No Drafts folder found');
  });
});
