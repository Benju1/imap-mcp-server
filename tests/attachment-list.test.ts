import { describe, it, expect } from 'vitest';
import tools from 'imapflow/lib/tools.js';
import { isTnef, listAttachments, TNEF_NOTE, uniqueNames } from '../src/utils/attachment-list.js';

const text = { part: '1', type: 'text/plain', parameters: { charset: 'utf-8' } };
const mixed = (...childNodes: any[]) => ({ type: 'multipart/mixed', childNodes });

describe('listAttachments', () => {
  it('returns undefined without a structure: unknown, not "none"', () => {
    expect(listAttachments(undefined)).toBeUndefined();
  });

  it('returns an empty list for a message with body parts only', () => {
    expect(listAttachments(text)).toEqual([]);
    expect(listAttachments({ type: 'multipart/alternative', childNodes: [text, { type: 'text/html' }] })).toEqual([]);
  });

  it('flags winmail.dat, by name or by content type alone', () => {
    const byName = { type: 'application/octet-stream', disposition: 'attachment', dispositionParameters: { filename: 'winmail.dat' } };
    const byType = { type: 'application/ms-tnef' };
    expect(listAttachments(mixed(text, byName, byType))).toEqual([
      { filename: 'winmail.dat', contentType: 'application/octet-stream', note: TNEF_NOTE },
      { filename: 'unknown', contentType: 'application/ms-tnef', note: TNEF_NOTE },
    ]);
  });

  it('lists regular attachments, marks inline images, keeps a forwarded message as one attachment', () => {
    const pdf = { type: 'application/pdf', parameters: { name: 'a.pdf' } };
    const logo = { type: 'image/png', id: '<logo>', parameters: { name: 'logo.png' } };
    const fwd = { type: 'message/rfc822', childNodes: [mixed(text, pdf)] };
    expect(listAttachments(mixed({ type: 'multipart/related', childNodes: [text, logo] }, pdf, fwd))).toEqual([
      { filename: 'logo.png', contentType: 'image/png', inline: true },
      { filename: 'a.pdf', contentType: 'application/pdf' },
      { filename: 'unknown', contentType: 'message/rfc822' },
    ]);
  });

  it('reads a text file sent as attachment, and a message that is only an attachment', () => {
    expect(listAttachments(mixed(text, { type: 'text/csv', disposition: 'attachment' }))).toHaveLength(1);
    expect(listAttachments({ type: 'application/pdf', parameters: { name: 'only.pdf' } })).toHaveLength(1);
  });

  it('understands the structure imapflow builds from a BODYSTRUCTURE response', () => {
    const v = (value: string) => ({ value });
    const leaf = [v('APPLICATION'), v('MS-TNEF'), [v('NAME'), v('winmail.dat')], null, null, v('BASE64'), v('4242'), null,
      [v('ATTACHMENT'), [v('FILENAME'), v('winmail.dat')]], null, null];
    const body = [v('TEXT'), v('PLAIN'), [v('CHARSET'), v('utf-8')], null, null, v('7BIT'), v('12'), v('1'), null, null, null, null];
    const structure = (tools as any).parseBodystructure([body, leaf, v('MIXED'), [v('BOUNDARY'), v('x')], null, null, null]);
    expect(listAttachments(structure)).toEqual([
      { filename: 'winmail.dat', contentType: 'application/ms-tnef', note: TNEF_NOTE },
    ]);
  });
});

it('uniqueNames keeps every attachment addressable', () => {
  expect(uniqueNames(['a.pdf', 'a.pdf', 'a (2).pdf', undefined, undefined, '.env', '.env'])).toEqual(
    ['a.pdf', 'a (2).pdf', 'a (2) (2).pdf', 'unknown', 'unknown (2)', '.env', '.env (2)']);
});

describe('isTnef', () => {
  it.each([['WINMAIL.DAT', ''], ['winmail (2).dat', ''], ['win.dat', ''], [undefined, 'application/vnd.ms-tnef']])('%s %s', (name, type) => {
    expect(isTnef(name as any, type)).toBe(true);
  });
  it('is false for other files', () => {
    expect(isTnef('daten.dat', 'application/octet-stream')).toBe(false);
    expect(isTnef(undefined, undefined)).toBe(false);
  });
});
