import net from 'node:net';

/**
 * Node's happy-eyeballs default gives every address only 250 ms to connect. A server with IPv4 and IPv6 addresses on a
 * host without IPv6 then fails whenever IPv4 needs longer, with an AggregateError that has an empty message.
 * imapflow and nodemailer connect through net/tls, so this process-wide default covers IMAP and SMTP.
 */
export const CONNECT_ATTEMPT_TIMEOUT_MS = 5000;

export function applyConnectDefaults(): void {
  if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
    net.setDefaultAutoSelectFamilyAttemptTimeout(CONNECT_ATTEMPT_TIMEOUT_MS);
  }
}
