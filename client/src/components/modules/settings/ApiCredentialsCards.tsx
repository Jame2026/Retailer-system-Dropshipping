import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Input } from '../../common/Input.js';
import { useNotification } from '../../../context/NotificationContext.js';
import { Key, Shield, Eye, EyeOff, Copy, Check } from 'lucide-react';

export interface ApiCredentialsCardsProps {
  cjEmail: string; setCjEmail: (v: string) => void;
  cjKey: string; setCjKey: (v: string) => void;
  balanceAlertThreshold: number; setBalanceAlertThreshold: (v: number) => void;
  zendropKey: string; setZendropKey: (v: string) => void;
}

export const ApiCredentialsCards: React.FC<ApiCredentialsCardsProps> = ({
  cjEmail, setCjEmail, cjKey, setCjKey,
  balanceAlertThreshold, setBalanceAlertThreshold,
  zendropKey, setZendropKey,
}) => {
  const { showToast } = useNotification();
  const [showCj, setShowCj] = useState(false);
  const [showZendrop, setShowZendrop] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!cjKey) return;
    await navigator.clipboard.writeText(cjKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showToast('success', 'Copied', 'CJ API key copied.');
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <div className="p-1.5 rounded-lg bg-teal-50"><Key className="w-4 h-4 text-teal-600" /></div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">CJ Dropshipping</h3>
            <p className="text-[11px] text-slate-500">Primary fulfillment supplier</p>
          </div>
          <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Connected
          </span>
        </div>

        <Input
          label="Account Email"
          value={cjEmail}
          onChange={(e) => setCjEmail(e.target.value)}
          placeholder="partner@example.com"
        />

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">API Key</label>
            {cjKey && (
              <button type="button" onClick={copy} className="text-xs text-teal-600 hover:text-teal-700 flex items-center gap-1">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
          <div className="relative">
            <input
              type={showCj ? 'text' : 'password'}
              value={cjKey}
              onChange={(e) => setCjKey(e.target.value)}
              placeholder="CJ6133116@api@..."
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500 pr-10"
            />
            <button type="button" onClick={() => setShowCj(!showCj)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showCj ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <Input
          label="Low Balance Alert ($)"
          type="number" step="10" min="0"
          value={balanceAlertThreshold}
          onChange={(e) => setBalanceAlertThreshold(Number(e.target.value) || 0)}
          helperText="Show warning when wallet drops below this"
        />
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <div className="p-1.5 rounded-lg bg-slate-100"><Shield className="w-4 h-4 text-slate-500" /></div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Zendrop</h3>
            <p className="text-[11px] text-slate-500">Backup supplier (optional)</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">API Token</label>
          <div className="relative">
            <input
              type={showZendrop ? 'text' : 'password'}
              value={zendropKey}
              onChange={(e) => setZendropKey(e.target.value)}
              placeholder="Paste Zendrop token (optional)"
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500 pr-10"
            />
            <button type="button" onClick={() => setShowZendrop(!showZendrop)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showZendrop ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ApiCredentialsCards;
