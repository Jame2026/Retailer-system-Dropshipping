import { Dialog } from "../../common/Dialog";
import { Button } from "../../common/Button";
import { orderService } from "../../../services/orderService";
import { useNotification } from "../../../context/NotificationContext";
import { AlertTriangle, Ban } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export interface CancelOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  orderNumber: string;
  supplierOrderId?: string | null;
  onSuccess: () => void;
}
export const CancelOrderModal: ParentComponent<CancelOrderModalProps> = __props => {
  const {
    showToast
  } = useNotification();
  const [reason, setReason] = createSignal('Customer requested cancellation');
  const [loading, setLoading] = createSignal(false);
  const predefinedReasons = ['Customer requested cancellation', 'Customer provided invalid delivery address', 'Item discontinued or out of stock', 'Suspicious or fraudulent transaction', 'Duplicate order created by customer'];
  const handleCancel = async () => {
    try {
      setLoading(true);
      await orderService.manualOverride({
        orderId: __props.orderId,
        action: 'CANCEL',
        notes: reason().trim() || 'Cancelled by admin'
      });
      showToast('success', 'Order Cancelled', `Order ${__props.orderNumber} cancelled and removed from fulfillment pipeline.`);
      __props.onSuccess();
      __props.onClose();
    } catch (err: any) {
      showToast('error', 'Cancellation Failed', err.message);
    } finally {
      setLoading(false);
    }
  };
  return <Dialog isOpen={__props.isOpen} onClose={__props.onClose} title={`Cancel Order ${__props.orderNumber}`} description="Stop processing, abort safety hold, and release factory reservation." maxWidth="md">
      <div class="space-y-4 text-slate-800">
        <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
          <AlertTriangle class="w-5 h-5 shrink-0 text-rose-600" />
          <span>
            {__props.supplierOrderId ? <>
                This order was already created with CJ Dropshipping (ID: <strong>{__props.supplierOrderId}</strong>).
                Cancelling will automatically delete the order from the supplier factory.
              </> : 'This order is currently pending and has not yet been charged or fulfilled by suppliers.'}
          </span>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">
            Cancellation Reason
          </label>
          <select value={reason()} onChange={e => setReason(e.target.value)} class="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-sm mb-2">
            {predefinedReasons.map(r => <option value={r}>
                {r}
              </option>)}
          </select>

          <textarea value={reason()} onChange={e => setReason(e.target.value)} rows={2} placeholder="Custom reason or merchant notes..." class="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600 shadow-sm" />
        </div>

        <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button variant="ghost" onClick={__props.onClose}>
            Keep Order
          </Button>
          <Button variant="danger" isLoading={loading()} onClick={handleCancel}>
            <Ban class="w-3.5 h-3.5" />
            Confirm Cancellation
          </Button>
        </div>
      </div>
    </Dialog>;
};
