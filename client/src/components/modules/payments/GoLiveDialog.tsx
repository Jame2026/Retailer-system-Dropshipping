import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from '../../common/Dialog.js';
import { Button } from '../../common/Button.js';

export interface GoLiveDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (confirmation: string) => void;
  busy?: boolean;
}

/**
 * Typing LIVE before the store starts charging real cards (DS-37).
 * The word is sent to the server, which refuses the switch without it, so this
 * is a real gate rather than a client-side courtesy.
 */
export const GoLiveDialog: React.FC<GoLiveDialogProps> = ({ open, onCancel, onConfirm, busy }) => {
  const [typed, setTyped] = useState('');
  const armed = typed.trim().toUpperCase() === 'LIVE';

  return (
    <Dialog isOpen={open} onClose={onCancel} title="Switch to live payments?" maxWidth="md">
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-xs text-rose-900">
            Real customer cards will be charged, and refunds will move real money. Make sure your
            live keys are from the same Stripe account as your payout bank details.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="go-live-confirm" className="block text-xs font-semibold text-slate-700">
            Type <span className="font-mono font-bold">LIVE</span> to confirm
          </label>
          <input
            id="go-live-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500"
            placeholder="LIVE"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button variant="danger" size="sm" disabled={!armed} isLoading={busy} onClick={() => onConfirm('LIVE')}>
            Switch to live
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
