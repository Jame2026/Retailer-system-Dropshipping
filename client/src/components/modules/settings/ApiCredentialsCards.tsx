import { Card } from "../../common/Card";
import { Input } from "../../common/Input";
import { useNotification } from "../../../context/NotificationContext";
import { Key, Shield, Eye, EyeOff, Copy, Check } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export interface ApiCredentialsCardsProps {
  cjEmail: string;
  setCjEmail: (v: string) => void;
  cjKey: string;
  setCjKey: (v: string) => void;
  balanceAlertThreshold: number;
  setBalanceAlertThreshold: (v: number) => void;
  zendropKey: string;
  setZendropKey: (v: string) => void;
}
export const ApiCredentialsCards: ParentComponent<ApiCredentialsCardsProps> = __props => {
  const {
    showToast
  } = useNotification();
  const [showCjKey, setShowCjKey] = createSignal(false);
  const [showZendropKey, setShowZendropKey] = createSignal(false);
  const [copiedKey, setCopiedKey] = createSignal(false);
  const copyText = async (text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
    showToast('success', 'Copied', 'CJ API Key copied to clipboard.');
  };
  return <>
      <Card className="space-y-4 border-slate-200 shadow-sm">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <div class="p-2 rounded-xl bg-teal-50 text-teal-600"><Key class="w-5 h-5" /></div>
            <div>
              <h3 class="text-sm font-bold text-slate-900">CJ Dropshipping Integration</h3>
              <p class="text-xs text-slate-500">Primary fulfillment provider credentials</p>
            </div>
          </div>
          <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-teal-50 text-teal-700 border-teal-200">
            Primary Supplier
          </span>
        </div>

        <div class="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-800 space-y-1">
          <div class="flex items-center justify-between font-bold">
            <span class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> CJ API 2.0 Connected
            </span>
            <span class="font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-teal-200 text-teal-800">
              100 reqs/min safe limit
            </span>
          </div>
          <p class="text-[11px] text-teal-700">Orders route automatically to this CJ account when verified.</p>
        </div>

        <div class="space-y-3">
          <Input label="CJ Account Email" value={__props.cjEmail} onChange={e => __props.setCjEmail(e.target.value)} placeholder="e.g. partner@example.com" />

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-semibold text-slate-700">CJ API Key / Access Token</label>
              {__props.cjKey && <button type="button" onClick={() => copyText(__props.cjKey)} class="text-xs text-teal-600 hover:text-teal-700 flex items-center gap-1 font-medium">
                  {copiedKey() ? <Check class="w-3.5 h-3.5" /> : <Copy class="w-3.5 h-3.5" />}
                  {copiedKey() ? 'Copied' : 'Copy Key'}
                </button>}
            </div>
            <div class="relative">
              <input type={showCjKey() ? 'text' : 'password'} value={__props.cjKey} onChange={e => __props.setCjKey(e.target.value)} placeholder="Paste CJ API Key (e.g. CJ5900404@api@...)" class="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all pr-10" />
              <button type="button" onClick={() => setShowCjKey(!showCjKey())} title={showCjKey() ? 'Hide API key' : 'View API key'} class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1">
                {showCjKey() ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4 text-teal-600" />}
              </button>
            </div>
          </div>

          <Input label="Low Balance Warning Threshold ($ USD)" type="number" step="10" min="0" value={__props.balanceAlertThreshold} onChange={e => __props.setBalanceAlertThreshold(Number(e.target.value) || 0)} helperText="Banner alert when wallet balance drops below this amount" />
        </div>
      </Card>

      <Card className="space-y-4 border-slate-200 shadow-sm">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <div class="p-2 rounded-xl bg-slate-100 text-slate-600"><Shield class="w-5 h-5" /></div>
            <div>
              <h3 class="text-sm font-bold text-slate-900">Zendrop Integration (Backup)</h3>
              <p class="text-xs text-slate-500">Failover fulfillment if an item is out of stock</p>
            </div>
          </div>
          <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-slate-100 text-slate-600 border-slate-200">
            Optional Backup
          </span>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Zendrop API Token</label>
          <div class="relative">
            <input type={showZendropKey() ? 'text' : 'password'} value={__props.zendropKey} onChange={e => __props.setZendropKey(e.target.value)} placeholder="Paste Zendrop Token (optional)" class="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all pr-10" />
            <button type="button" onClick={() => setShowZendropKey(!showZendropKey())} title={showZendropKey() ? 'Hide token' : 'View token'} class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1">
              {showZendropKey() ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4 text-teal-600" />}
            </button>
          </div>
        </div>
      </Card>
    </>;
};
export default ApiCredentialsCards;
