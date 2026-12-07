import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Input } from '../../common/Input.js';
import { Button } from '../../common/Button.js';
import { sourcingService } from '../../../services/sourcingService.js';
import { useNotification } from '../../../context/NotificationContext.js';
import { Key, Shield, Eye, EyeOff, RefreshCw } from 'lucide-react';

export interface ApiCredentialsCardsProps {
  cjEmail: string; setCjEmail: (v: string) => void;
  cjKey: string; setCjKey: (v: string) => void;
  cjKeyConfigured: boolean;
  cjKeyMasked: string;
  balanceAlertThreshold: number; setBalanceAlertThreshold: (v: number) => void;
  zendropKey: string; setZendropKey: (v: string) => void;
  zendropConfigured: boolean;
  zendropMasked: string;
}

export const ApiCredentialsCards: React.FC<ApiCredentialsCardsProps> = ({
  cjEmail, setCjEmail, cjKey, setCjKey, cjKeyConfigured, cjKeyMasked,
  balanceAlertThreshold, setBalanceAlertThreshold,
  zendropKey, setZendropKey, zendropConfigured, zendropMasked,
}) => {
  const { showToast } = useNotification();
  const [showCj, setShowCj] = useState(false);
  const [showZendrop, setShowZendrop] = useState(false);
  const [testingCj, setTestingCj] = useState(false);

  const testConnection = async () => {
    setTestingCj(true);
    try {
      const info = await sourcingService.getCjAccountInfo(true);
      if (info?.connected) {
        showToast('success', 'CJ Connected', `Supplier #${info.openId || '—'} · Wallet $${Number(info.balance?.amount || 0).toFixed(2)}`);
      } else {
        showToast('warning', 'CJ Disconnected', 'API check returned disconnected state. Verify your key.');
      }
    } catch (err: any) {
      showToast('error', 'CJ Connection Failed', err?.message || 'Unable to verify CJ credentials.');
    } finally {
      setTestingCj(false);
    }
  };

  return (
    <div id="credentials" className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#f0faf9]"><Key className="w-4 h-4 text-[#0E8478]" /></div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">CJ Dropshipping</h3>
              <p className="text-[11px] text-slate-500">Primary fulfillment supplier</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              cjKeyConfigured ? 'bg-[#f0faf9] text-[#0E8478] border-[#0E8478]/25' : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}>
              {cjKeyConfigured ? `Saved (${cjKeyMasked || 'masked'})` : 'Not Set'}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={testConnection} isLoading={testingCj}>
              <RefreshCw className="w-3 h-3" /> Test
            </Button>
          </div>
        </div>

        <Input label="Account Email" value={cjEmail} onChange={(e) => setCjEmail(e.target.value)} placeholder="partner@example.com" />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            API Key {cjKeyConfigured ? '(leave blank to keep current key)' : ''}
          </label>
          <div className="relative">
            <input
              type={showCj ? 'text' : 'password'}
              value={cjKey}
              onChange={(e) => setCjKey(e.target.value)}
              placeholder={cjKeyConfigured ? `Configured (${cjKeyMasked}) — enter new key to rotate` : 'Paste CJ API key...'}
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0E8478] pr-10"
            />
            <button type="button" onClick={() => setShowCj(!showCj)} aria-label="Toggle API key visibility" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showCj ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <Input
          label="Low Balance Alert ($)" type="number" step="10" min="0"
          value={balanceAlertThreshold} onChange={(e) => setBalanceAlertThreshold(Number(e.target.value) || 0)}
          helperText="Warn when wallet drops below this amount"
        />
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-slate-100"><Shield className="w-4 h-4 text-slate-500" /></div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Zendrop</h3>
              <p className="text-[11px] text-slate-500">Backup supplier (optional)</p>
            </div>
          </div>
          {zendropConfigured && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f0faf9] text-[#0E8478] border border-[#0E8478]/25">
              Saved ({zendropMasked})
            </span>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            API Token {zendropConfigured ? '(leave blank to keep current)' : ''}
          </label>
          <div className="relative">
            <input
              type={showZendrop ? 'text' : 'password'}
              value={zendropKey}
              onChange={(e) => setZendropKey(e.target.value)}
              placeholder={zendropConfigured ? `Configured (${zendropMasked}) — enter new token to replace` : 'Paste Zendrop token (optional)'}
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0E8478] pr-10"
            />
            <button type="button" onClick={() => setShowZendrop(!showZendrop)} aria-label="Toggle token visibility" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showZendrop ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ApiCredentialsCards;
