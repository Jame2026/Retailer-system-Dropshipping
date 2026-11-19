import { Card } from "../../common/Card";
import { CheckCircle2 } from "lucide-solid";
import { ParentComponent } from "solid-js";
export const BackgroundWorkersCard: ParentComponent = () => {
  return <Card className="space-y-4">
      <div class="flex items-center gap-2.5 pb-2 border-b border-slate-100">
        <CheckCircle2 class="w-5 h-5 text-teal-600" />
        <h3 class="text-sm font-bold text-slate-900">Background Workers Status</h3>
      </div>

      <div class="space-y-2 text-xs">
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-slate-700 font-medium">holdBuffer.worker (6h timer)</span>
          <span class="text-teal-700 font-bold">● Active (2m cycle)</span>
        </div>
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-slate-700 font-medium">trackingSync.job (USPS/CJ)</span>
          <span class="text-teal-700 font-bold">● Active (15m cycle)</span>
        </div>
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-slate-700 font-medium">retryBilling.job</span>
          <span class="text-teal-700 font-bold">● Active (1h cycle)</span>
        </div>
      </div>
    </Card>;
};
