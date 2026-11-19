import { Card } from "../../common/Card";
import { Button } from "../../common/Button";
import { MapPin, Edit2, Truck } from "lucide-solid";
import { ParentComponent } from "solid-js";
export interface OrderShippingAddressCardProps {
  shippingName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  shippingAddress1?: string | null;
  shippingAddress2?: string | null;
  shippingCity?: string | null;
  shippingProvince?: string | null;
  shippingZip?: string | null;
  shippingCountry?: string | null;
  shippingCountryCode?: string | null;
  onEdit: () => void;
}
export const OrderShippingAddressCard: ParentComponent<OrderShippingAddressCardProps> = __props => {
  return <Card className="space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <MapPin class="w-4 h-4 text-teal-600" />
          Shipping Address
        </h3>
        <Button variant="outline" size="sm" onClick={__props.onEdit} className="text-xs py-1">
          <Edit2 class="w-3 h-3" />
          Edit Address
        </Button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <p class="text-slate-500 uppercase font-semibold text-[10px]">Recipient</p>
          <p class="text-sm font-bold text-slate-900 mt-0.5">{__props.shippingName || '—'}</p>
          <p class="text-slate-600 mt-0.5">{__props.customerEmail || 'No Email'}</p>
          <p class="text-slate-500 font-mono mt-0.5">{__props.customerPhone || 'No Phone'}</p>
        </div>

        <div>
          <p class="text-slate-500 uppercase font-semibold text-[10px]">Address</p>
          <p class="text-slate-800 mt-0.5 font-medium">{__props.shippingAddress1 || '—'}</p>
          {__props.shippingAddress2 && <p class="text-slate-500 font-medium">{__props.shippingAddress2}</p>}
          <p class="text-slate-900 mt-0.5 font-bold">{__props.shippingCity}, {__props.shippingProvince} {__props.shippingZip}</p>
          <p class="text-slate-500">{__props.shippingCountry}</p>
        </div>
      </div>

      <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
        <span class="text-[11px] text-slate-500">Destination: <strong class="text-slate-800">{__props.shippingCountry || 'US'}</strong></span>
        <a href={`/admin/shipping?country=${__props.shippingCountryCode || 'US'}`} class="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-lg border border-teal-200 transition-colors">
          <Truck class="w-3.5 h-3.5" />
          Check Live Shipping Rates →
        </a>
      </div>
    </Card>;
};
