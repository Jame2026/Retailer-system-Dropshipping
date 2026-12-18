import React from 'react';
import { Card } from '../../common/Card.js';
import { Input } from '../../common/Input.js';
import { Button } from '../../common/Button.js';
import { Sliders, RefreshCw } from 'lucide-react';
import { PricingRulesDTO } from '../../../types/catalog.types.js';

export interface PricingAutomationCardProps {
  rules: PricingRulesDTO;
  onChangeRules: (updated: PricingRulesDTO) => void;
  onApplyToAll: () => void;
  applyingToAll: boolean;
  totalProducts?: number;
}

export const PricingAutomationCard: React.FC<PricingAutomationCardProps> = ({
  rules, onChangeRules, onApplyToAll, applyingToAll, totalProducts = 0,
}) => {
  const set = (patch: Partial<PricingRulesDTO>) => onChangeRules({ ...rules, ...patch });

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <Sliders className="w-4 h-4 text-primary-dark" />
        <h3 className="text-sm font-bold text-slate-900">Pricing & Automation</h3>
        <span className="ml-auto text-[10px] font-mono font-bold text-primary-dark bg-primary-tint px-2 py-0.5 rounded border border-primary/25">
          (Cost + Ship) × {rules.globalMultiplier}x + ${rules.shippingBuffer}
          {rules.charmPricingEnabled ? ` → .${Math.round((rules.charmCents ?? 0.99) * 100)}` : ''}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Markup Multiplier"
          type="number" step="0.1" min="1.0"
          value={rules.globalMultiplier}
          onChange={(e) => set({ globalMultiplier: Number(e.target.value) || 1.0 })}
          helperText="e.g. 2.5× wholesale cost"
        />
        <Input
          label="Shipping Buffer ($)"
          type="number" step="0.5" min="0"
          value={rules.shippingBuffer}
          onChange={(e) => set({ shippingBuffer: Number(e.target.value) || 0 })}
          helperText="Added to every order"
        />
        <Input
          label="Min Margin Alert (%)"
          type="number" step="1" min="10" max="90"
          value={rules.minMarginPercent}
          onChange={(e) => set({ minMarginPercent: Number(e.target.value) || 10 })}
          helperText="Warn below this margin"
        />
        <Input
          label="Hold Buffer (minutes)"
          type="number" step="5" min="0" max="1440"
          value={rules.holdDurationMinutes ?? 360}
          onChange={(e) => set({ holdDurationMinutes: Number(e.target.value) || 0 })}
          helperText="Cancel window before dispatch"
        />
        <Input
          label="Max Auto-Dispatch ($)"
          type="number" step="25" min="20"
          value={rules.maxAutoFulfillAmount ?? 300}
          onChange={(e) => set({ maxAutoFulfillAmount: Number(e.target.value) || 50 })}
          helperText="Above this → manual review"
        />
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Price Ending</label>
          <select
            value={rules.charmPricingEnabled ? String(rules.charmCents ?? 0.99) : 'off'}
            onChange={(e) => {
              const v = e.target.value;
              v === 'off'
                ? set({ charmPricingEnabled: false })
                : set({ charmPricingEnabled: true, charmCents: Number(v) });
            }}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary"
          >
            <option value="0.99">.99 — $29.99</option>
            <option value="0.95">.95 — $29.95</option>
            <option value="0.00">.00 — $30.00</option>
            <option value="off">Exact (no rounding)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-slate-100">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={rules.autoDispatchEnabled ?? true}
            onChange={(e) => set({ autoDispatchEnabled: e.target.checked })}
            className="w-4 h-4 rounded accent-primary-dark"
          />
          <span className="text-xs font-semibold text-slate-800">Auto-dispatch after hold</span>
        </label>
        <Button variant="outline" size="sm" onClick={onApplyToAll} isLoading={applyingToAll}>
          <RefreshCw className="w-3.5 h-3.5" />
          Apply to {totalProducts ? `${totalProducts} products` : 'all'}
        </Button>
      </div>
    </Card>
  );
};
