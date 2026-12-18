import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Button } from '../../common/Button.js';
import { Check, Copy, Webhook } from 'lucide-react';
import { formatDate } from '../../../utils/formatDate.js';
import type { WebhookInfo } from '../../../types/payments.types.js';

export interface WebhookInfoCardProps {
  webhook: WebhookInfo | null;
}

/**
 * The endpoint to paste into Stripe, and the events it must be subscribed to (DS-37).
 * "Last event received" is the quickest way to tell a webhook that was never
 * wired up from one that is wired up but failing.
 */
export const WebhookInfoCard: React.FC<WebhookInfoCardProps> = ({ webhook }) => {
  const [copied, setCopied] = useState(false);

  if (!webhook) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(webhook.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <div className="p-1.5 rounded-lg bg-slate-100"><Webhook className="w-4 h-4 text-slate-600" /></div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Webhook endpoint</h3>
          <p className="text-[11px] text-slate-500">Stripe Dashboard → Developers → Webhooks → Add endpoint</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-700">Endpoint URL</label>
        <div className="flex gap-2">
          <code className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50 text-slate-800 truncate">
            {webhook.url}
          </code>
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">
          This is the server's own address. On a laptop it is only reachable through{' '}
          <code className="font-mono">stripe listen</code>.
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-700">Subscribe to these events</p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
          {webhook.events.map((event) => (
            <li key={event} className="text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
              {event}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 pt-1 border-t border-slate-100">
        <span>
          Signing secret:{' '}
          <span className={webhook.signingSecretSet ? 'font-bold text-primary-dark' : 'font-bold text-amber-700'}>
            {webhook.signingSecretSet ? `set (${webhook.signingSecretSource})` : 'not set'}
          </span>
        </span>
        <span>
          Last event:{' '}
          {webhook.lastEvent ? (
            <span className="font-medium text-slate-800">
              {webhook.lastEvent.type} · {formatDate(webhook.lastEvent.receivedAt)}
            </span>
          ) : (
            <span className="font-medium text-amber-700">none received yet</span>
          )}
        </span>
      </div>
    </Card>
  );
};
