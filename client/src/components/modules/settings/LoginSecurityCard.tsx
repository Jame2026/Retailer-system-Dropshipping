import { Card } from "../../common/Card";
import { Input } from "../../common/Input";
import { Button } from "../../common/Button";
import { DynamicSettings } from "../../../services/authService";
import { ShieldCheck, Save, RefreshCw, LogOut } from "lucide-solid";
import { ParentComponent } from "solid-js";
export interface LoginSecurityCardProps {
  security: DynamicSettings | null;
  securityForm: DynamicSettings | null;
  setField: <K extends keyof DynamicSettings>(key: K, value: DynamicSettings[K]) => void;
  isSuperadmin: boolean;
  savingSecurity: boolean;
  onSaveSecurity: () => void;
  onReset: () => void;
  onSignOut: () => void;
}
export const LoginSecurityCard: ParentComponent<LoginSecurityCardProps> = __props => {
  return <Card className="space-y-4">
      <div class="flex items-center justify-between pb-2 border-b border-slate-200">
        <div class="flex items-center gap-2.5">
          <ShieldCheck class="w-5 h-5 text-teal-600" />
          <div>
            <h3 class="text-sm font-bold text-slate-900">Login Security & Rate Limits</h3>
            <p class="text-xs text-slate-500">Protection against brute-force and credential attacks</p>
          </div>
        </div>
        <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200">
          Enforced
        </span>
      </div>

      {!__props.securityForm ? <p class="text-xs text-slate-500 py-4 text-center">Loading security settings…</p> : <div class="space-y-3">
          <label class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <div>
              <span class="text-xs text-slate-800 font-bold block">
                Require 2-Factor Authentication (OTP)
              </span>
              <span class="text-[11px] text-slate-500">
                Enforces mobile authenticator verification for all admin logins
              </span>
            </div>
            <input type="checkbox" checked={__props.securityForm['auth.requireOtp']} disabled={!__props.isSuperadmin} onChange={e => __props.setField('auth.requireOtp', e.target.checked)} class="w-4 h-4 accent-teal-500 disabled:opacity-40" />
          </label>

          <div class="grid grid-cols-2 gap-3">
            <Input label="2FA Code Length (Digits)" type="number" min={4} max={8} disabled={!__props.isSuperadmin} value={__props.securityForm['auth.otpLength']} onChange={e => __props.setField('auth.otpLength', Number(e.target.value))} helperText="Standard is 6 digits" />
            <Input label="Clock Drift Tolerance (Steps)" type="number" min={0} max={2} disabled={!__props.isSuperadmin} value={__props.securityForm['auth.otpWindowSteps']} onChange={e => __props.setField('auth.otpWindowSteps', Number(e.target.value))} helperText="Tolerates mobile clock skew" />
            <Input label="Max Failed Logins" type="number" min={1} disabled={!__props.isSuperadmin} value={__props.securityForm['rateLimit.login.max']} onChange={e => __props.setField('rateLimit.login.max', Number(e.target.value))} helperText="Threshold before temporary lockout" />
            <Input label="Lockout Duration (Seconds)" type="number" min={10} disabled={!__props.isSuperadmin} value={__props.securityForm['rateLimit.login.windowSec']} onChange={e => __props.setField('rateLimit.login.windowSec', Number(e.target.value))} helperText="Duration of login rate limit" />
            <Input label="Max 2FA Attempts" type="number" min={1} disabled={!__props.isSuperadmin} value={__props.securityForm['rateLimit.otp.max']} onChange={e => __props.setField('rateLimit.otp.max', Number(e.target.value))} helperText="Per verification challenge" />
            <Input label="API Limit (Per 15 Min)" type="number" min={1} disabled={!__props.isSuperadmin} value={__props.securityForm['rateLimit.api.max']} onChange={e => __props.setField('rateLimit.api.max', Number(e.target.value))} helperText="Global admin API ceiling" />
          </div>

          {!__props.isSuperadmin && <p class="text-[11px] text-amber-600 bg-amber-50 p-2 rounded-lg border border-amber-200">
              Read-only: superadmin role required to modify security settings.
            </p>}

          <div class="flex items-center gap-2 pt-1">
            <Button variant="primary" size="sm" onClick={__props.onSaveSecurity} isLoading={__props.savingSecurity} disabled={!__props.isSuperadmin}>
              <Save class="w-3.5 h-3.5" />
              Apply security settings
            </Button>
            <Button variant="ghost" size="sm" onClick={__props.onReset} disabled={__props.savingSecurity}>
              <RefreshCw class="w-3.5 h-3.5" />
              Reset
            </Button>
            <div class="flex-1" />
            <Button variant="outline" size="sm" onClick={__props.onSignOut}>
              <LogOut class="w-3.5 h-3.5" />
              Sign out
            </Button>
          </div>
        </div>}
    </Card>;
};
