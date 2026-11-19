import { Dialog } from "../../common/Dialog";
import { Input } from "../../common/Input";
import { Select } from "../../common/Select";
import { Button } from "../../common/Button";
import { US_STATES } from "../../../config/constants";
import { addressEditSchema, AddressEditFormData } from "../../../validators/orderForm.validator";
import { useNotification } from "../../../context/NotificationContext";
import { createSignal, ParentComponent } from "solid-js";
export interface AddressEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  initialAddress: {
    shippingName: string;
    shippingAddress1: string;
    shippingAddress2?: string | null;
    shippingCity: string;
    shippingProvince: string;
    shippingZip: string;
    customerPhone?: string | null;
  };
  onSave: (data: AddressEditFormData) => Promise<void>;
}
export const AddressEditorModal: ParentComponent<AddressEditorModalProps> = __props => {
  const {
    showToast
  } = useNotification();
  const [formData, setFormData] = createSignal<AddressEditFormData>({
    shippingName: __props.initialAddress.shippingName,
    shippingAddress1: __props.initialAddress.shippingAddress1,
    shippingAddress2: __props.initialAddress.shippingAddress2 || '',
    shippingCity: __props.initialAddress.shippingCity,
    shippingProvince: __props.initialAddress.shippingProvince,
    shippingZip: __props.initialAddress.shippingZip,
    customerPhone: __props.initialAddress.customerPhone || ''
  });
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const stateOptions = US_STATES.map(s => ({
    value: s.name,
    label: `${s.name} (${s.code})`
  }));
  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setErrors({});
    const result = addressEditSchema.safeParse(formData());
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) fieldErrors[String(err.path[0])] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    try {
      setIsSubmitting(true);
      await __props.onSave(result.data);
      showToast('success', 'Address Updated', 'Customer US address has been cleaned and saved.');
      __props.onClose();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };
  return <Dialog isOpen={__props.isOpen} onClose={__props.onClose} title="Edit US Customer Address" description="Clean and validate recipient delivery address before factory dispatch." maxWidth="lg">
      <form onSubmit={handleSubmit} class="space-y-4 text-slate-800">
        <Input label="Recipient Full Name" value={formData().shippingName} onChange={e => setFormData({
        ...formData(),
        shippingName: e.target.value
      })} error={errors().shippingName} placeholder="e.g. John Doe" />

        <Input label="Street Address Line 1" value={formData().shippingAddress1} onChange={e => setFormData({
        ...formData(),
        shippingAddress1: e.target.value
      })} error={errors().shippingAddress1} placeholder="e.g. 742 Evergreen Terrace" />

        <Input label="Apartment / Suite / Unit (Optional)" value={formData().shippingAddress2 || ''} onChange={e => setFormData({
        ...formData(),
        shippingAddress2: e.target.value
      })} placeholder="e.g. Apt 4B" />

        <div class="grid grid-cols-2 gap-4">
          <Input label="City" value={formData().shippingCity} onChange={e => setFormData({
          ...formData(),
          shippingCity: e.target.value
        })} error={errors().shippingCity} placeholder="Springfield" />

          <Select label="State / Province" value={formData().shippingProvince} options={stateOptions} onChange={e => setFormData({
          ...formData(),
          shippingProvince: e.target.value
        })} error={errors().shippingProvince} />
        </div>

        <div class="grid grid-cols-2 gap-4">
          <Input label="5-Digit US ZIP Code" value={formData().shippingZip} onChange={e => setFormData({
          ...formData(),
          shippingZip: e.target.value
        })} error={errors().shippingZip} placeholder="97477" />

          <Input label="Customer Phone" value={formData().customerPhone || ''} onChange={e => setFormData({
          ...formData(),
          customerPhone: e.target.value
        })} placeholder="+1 555-0199" />
        </div>

        <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={__props.onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting()}>
            Save & Normalize Address
          </Button>
        </div>
      </form>
    </Dialog>;
};
