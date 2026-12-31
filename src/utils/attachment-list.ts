import type { AttachmentInfo } from '../types/index.js';

/** Said on every winmail.dat, so that a caller never reads it as "no attachment". */
export const TNEF_NOTE =
  'winmail.dat (TNEF, Outlook rich text): the real attachments are packed inside and are NOT listed or read here. '
  + 'Do not report this message as having no attachment.';

export function isTnef(filename?: string, contentType?: string): boolean {
  return /^(winmail|win)( \(\d+\))?\.dat$/i.test((filename ?? '').trim())
    || /^application\/(vnd\.)?ms-tnef$/i.test((contentType ?? '').trim());
}

/**
 * One name per attachment, so that each can be downloaded: a repeated "a.pdf" becomes "a (2).pdf", a missing
 * name "unknown". Listing and download both use this, in message order.
 */
export function uniqueNames(filenames: Array<string | undefined>): string[] {
  const used = new Set<string>();
  return filenames.map((filename) => {
    const name = filename || 'unknown';
    const dot = name.lastIndexOf('.') > 0 ? name.lastIndexOf('.') : name.length;
    let unique = name;
    for (let n = 2; used.has(unique); n++) unique = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    used.add(unique);
    return unique;
  });
}

/**
 * Attachment names from an imapflow BODYSTRUCTURE, without fetching the message.
 * Returns undefined when the server sent no structure (unknown, not "none").
 * A forwarded message (message/rfc822) is one attachment, its own parts are not listed.
 */
export function listAttachments(structure: any): AttachmentInfo[] | undefined {
  if (!structure) return undefined;
  const found: AttachmentInfo[] = [];

  const walk = (node: any): void => {
    const contentType = String(node?.type ?? '').toLowerCase();
    if (contentType.startsWith('multipart/')) {
      (node.childNodes ?? []).forEach(walk);
      return;
    }
    const filename = node?.dispositionParameters?.filename || node?.parameters?.name || undefined;
    const disposition = String(node?.disposition ?? '').toLowerCase();
    if (!filename && disposition !== 'attachment' && contentType.startsWith('text/')) return; // message body
    found.push({
      filename: filename ?? 'unknown',
      contentType,
      ...(disposition === 'inline' || (!disposition && node?.id && contentType.startsWith('image/')) ? { inline: true } : {}),
      ...(isTnef(filename, contentType) ? { note: TNEF_NOTE } : {}),
    });
  };

  walk(structure);
  const names = uniqueNames(found.map(a => a.filename));
  return found.map((a, i) => ({ ...a, filename: names[i] }));
}
