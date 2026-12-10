import React from 'react';
import {
  PaymentCategory,
  PaymentMethod,
  enabledPaymentMethods,
  paymentCategoryLabels,
  paymentCategoryOrder,
} from '../../config/paymentMethods.js';

export interface PaymentMethodIconsProps {
  /** Defaults to every method enabled in the config. */
  methods?: PaymentMethod[];
  /** Icon height: sm = 24px, md = 32px. */
  size?: 'sm' | 'md';
  /** Group the chips under a heading per category. */
  groupByCategory?: boolean;
  /** Show the method name as text beside each icon. */
  showLabel?: boolean;
  className?: string;
}

const iconHeight: Record<'sm' | 'md', string> = { sm: 'h-6', md: 'h-8' };

/**
 * Display only. These icons never start a payment — the customer pays on the
 * processor's hosted page. Methods are filtered by `enabled` upstream, so a
 * method switched off in the config can never reach this component.
 */
const MethodChip: React.FC<{ method: PaymentMethod; size: 'sm' | 'md'; showLabel: boolean }> = ({
  method,
  size,
  showLabel,
}) => (
  <li className="group relative">
    <span
      tabIndex={0}
      aria-describedby={`payment-tip-${method.id}`}
      className="flex items-center gap-2 bg-white border border-line rounded-[6px] px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
    >
      <img
        src={method.icon}
        alt={method.label}
        loading="lazy"
        className={`${iconHeight[size]} w-auto`}
      />
      {showLabel && <span className="text-xs font-medium text-slate-700 pr-0.5">{method.label}</span>}
    </span>

    {/* Visual tooltip only; the name is already available via the image alt. */}
    <span
      id={`payment-tip-${method.id}`}
      role="tooltip"
      className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
    >
      {method.label}
    </span>
  </li>
);

export const PaymentMethodIcons: React.FC<PaymentMethodIconsProps> = ({
  methods = enabledPaymentMethods,
  size = 'sm',
  groupByCategory = false,
  showLabel = false,
  className = '',
}) => {
  if (methods.length === 0) return null;

  if (!groupByCategory) {
    return (
      <ul
        aria-label="Accepted payment methods"
        className={`flex flex-wrap items-center gap-2 ${className}`}
      >
        {methods.map((method) => (
          <MethodChip key={method.id} method={method} size={size} showLabel={showLabel} />
        ))}
      </ul>
    );
  }

  // Only categories that actually have a method to show get a heading.
  const groups = paymentCategoryOrder
    .map((category: PaymentCategory) => ({
      category,
      items: methods.filter((m) => m.category === category),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className={`space-y-4 ${className}`}>
      {groups.map(({ category, items }) => (
        <section key={category} className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {paymentCategoryLabels[category]}
          </h3>
          <ul
            aria-label={`Accepted payment methods: ${paymentCategoryLabels[category]}`}
            className="flex flex-wrap items-center gap-2"
          >
            {items.map((method) => (
              <MethodChip key={method.id} method={method} size={size} showLabel={showLabel} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
