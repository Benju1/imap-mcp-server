/**
 * Best-effort human-readable reason for a thrown value. imapflow and Node errors often carry the useful part not in
 * `message` (which can be empty) but in `responseText`, `response`, `serverResponseCode` or `code`.
 * Never returns an empty string.
 */
export function describeError(err: unknown): string {
  if (err === null || err === undefined) return 'unknown error (nothing thrown)';
  if (typeof err === 'string') return err.trim() || 'unknown error (empty string thrown)';
  if (typeof err !== 'object') return String(err);
  const e = err as Record<string, unknown>;
  const parts: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === 'string' && v.trim() && !parts.includes(v.trim())) parts.push(v.trim());
  };
  add(e.message);
  add(e.responseText);
  add(e.response);
  add(e.serverResponseCode);
  add(e.code);
  if (typeof e.name === 'string' && e.name !== 'Error') add(e.name);
  if (parts.length === 0) {
    const ctor = (err as { constructor?: { name?: string } }).constructor?.name;
    return `unknown error (${ctor || 'Error'} without message)`;
  }
  return parts.join(' / ');
}
