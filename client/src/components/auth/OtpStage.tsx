import { Input } from "../common/Input";
import { Button } from "../common/Button";
import { ArrowLeft } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export interface OtpStageProps {
  loading: boolean;
  error: string;
  onSubmit: (otp: string) => void;
  onBack: () => void;
}
export const OtpStage: ParentComponent<OtpStageProps> = __props => {
  const [otp, setOtp] = createSignal('');
  return <form onSubmit={e => {
    e.preventDefault();
    __props.onSubmit(otp().trim());
  }} class="space-y-4">
      <Input label="Authentication code" inputMode="numeric" autocomplete="one-time-code" autofocus maxLength={8} required value={otp()} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" className="text-center text-2xl tracking-[0.5em] font-mono" helperText="Open your authenticator app and enter the current code." />
      {__props.error && <p class="text-xs text-rose-400 font-medium">{__props.error}</p>}
      <Button type="submit" className="w-full" size="lg" isLoading={__props.loading} disabled={otp().trim().length < 4}>
        Verify &amp; continue
      </Button>
      <button type="button" onClick={__props.onBack} class="w-full text-xs text-slate-500 hover:text-slate-900 inline-flex items-center justify-center gap-1">
        <ArrowLeft class="w-3.5 h-3.5" /> Back to sign in
      </button>
    </form>;
};
export default OtpStage;
