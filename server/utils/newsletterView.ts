/** Helpers for newsletter subscribers (DS-56). */

/** "jane.doe@example.com" → "ja***@example.com": enough for an audit trail, not the address itself. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`;
}

/** One CSV cell. Quotes when needed, and stops a spreadsheet reading a value as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export interface SubscriberRow {
  email: string;
  source: string;
  consentedAt: Date;
  createdAt: Date;
}

export function subscribersCsv(rows: SubscriberRow[]): string {
  const lines = ['email,source,subscribed_at,consented_at'];
  for (const row of rows) {
    lines.push([row.email, row.source, row.createdAt.toISOString(), row.consentedAt.toISOString()].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}
