import { ErrorCorrectionLevel, QRCodeSVG } from "solid-qr-code";
import { Input } from "../common/Input";
import { Button } from "../common/Button";
import { useNotification } from "../../context/NotificationContext";
import { ShieldCheck, Copy, RefreshCw } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export interface TwoFactorSetupStageProps {
  loading: boolean;
  error: string;
  secret: string;
  otpauthUri: string;
  onSubmit: (otp: string) => void;
  onRotate: () => void;
}
export const TwoFactorSetupStage: ParentComponent<TwoFactorSetupStageProps> = __props => {
  const {
    showToast
  } = useNotification();
  const [otp, setOtp] = createSignal('');
  const copySecret = async () => {
    await navigator.clipboard.writeText(__props.secret);
    showToast('success', 'Secret copied', 'Paste it into your authenticator app manually.');
  };
  return <form onSubmit={e => {
    e.preventDefault();
    __props.onSubmit(otp().trim());
  }} class="space-y-4">
      <ol class="text-xs text-slate-400 space-y-1 list-decimal list-inside">
        <li>Open Google Authenticator, Authy, 1Password or similar.</li>
        <li>Scan this QR code (or enter the key manually).</li>
        <li>Enter the 6-digit code it shows to activate.</li>
      </ol>

      <div class="flex justify-center py-2">
        <div class="bg-white p-3 rounded-xl">
          <QRCodeSVG value={__props.otpauthUri} width={168} height={168} level={ErrorCorrectionLevel.MEDIUM} backgroundColor="#ffffff" foregroundColor="#000000" backgroundAlpha={1} foregroundAlpha={1} />
        </div>
      </div>

      <div class="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
        <code class="flex-1 font-mono text-[11px] text-teal-300 break-all select-all">
          {__props.secret}
        </code>
        <button type="button" onClick={copySecret} class="text-slate-400 hover:text-teal-300 transition-colors" title="Copy secret">
          <Copy class="w-4 h-4" />
        </button>
        <button type="button" onClick={__props.onRotate} class="text-slate-400 hover:text-teal-300 transition-colors" title="Generate a new secret">
          <RefreshCw class="w-4 h-4" />
        </button>
      </div>

      <Input label="Confirmation code" inputMode="numeric" autocomplete="one-time-code" autofocus maxLength={8} required value={otp()} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" className="text-center text-xl tracking-[0.4em] font-mono" />

      {__props.error && <p class="text-xs text-rose-400 font-medium">{__props.error}</p>}

      <Button type="submit" className="w-full" size="lg" isLoading={__props.loading} disabled={otp().trim().length < 4}>
        <ShieldCheck class="w-4 h-4" />
        Activate two-factor &amp; sign in
      </Button>
    </form>;
};
export default TwoFactorSetupStage;
