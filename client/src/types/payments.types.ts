/** Shapes returned by the admin Payments API (DS-37). No secret ever appears here. */

export type PaymentMode = 'test' | 'live';
export type SettingSource = 'database' | 'env' | 'unset';

export interface SecretView {
  isSet: boolean;
  masked: string;
  source: SettingSource;
}

export interface PaymentSettings {
  provider: string;
  mode: PaymentMode;
  enabled: boolean;
  currency: string;
  statementDescriptor: string | null;
  publishableKey: string;
  secretKey: SecretView;
  webhookSecret: SecretView;
  encryptionConfigured: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface PaymentSettingsUpdate {
  mode?: PaymentMode;
  enabled?: boolean;
  currency?: string;
  statementDescriptor?: string | null;
  publishableKey?: string;
  secretKey?: string;
  webhookSecret?: string;
  confirmLive?: string;
}

export interface ConnectionResult {
  ok: boolean;
  accountId: string | null;
  livemode: boolean | null;
  mode: PaymentMode;
  error: string | null;
}

export interface WebhookInfo {
  url: string;
  events: string[];
  signingSecretSet: boolean;
  signingSecretSource: SettingSource;
  lastEvent: { eventId: string; type: string; receivedAt: string } | null;
}

export interface PaymentRow {
  id: string;
  orderNumber: string;
  customerEmail: string;
  currency: string;
  amountCents: number;
  refundedCents: number;
  financialStatus: string;
  orderStatus: string;
  paymentIntentId: string | null;
  disputeStatus: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PaymentListResponse {
  payments: PaymentRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
  statusCounts: Record<string, number>;
}

export interface PaymentFilters {
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface RefundableView {
  paidCents: number;
  refundedCents: number;
  refundableCents: number;
  currency: string;
  paymentIntentId: string | null;
}

export interface StripeRefund {
  id: string;
  amountCents: number;
  status: string | null;
  reason: string | null;
  createdAt: string;
}

export interface StripeSide {
  paymentIntentId: string;
  stripeStatus: string;
  amountCents: number;
  amountReceivedCents: number;
  currency: string;
  paymentMethod: string[];
  refunds: StripeRefund[];
  disputes: StripeRefund[];
}

export interface TimelineEntry {
  at: string;
  label: string;
  detail?: string;
}

export interface AuditEntry {
  id: string;
  actorEmail: string;
  action: string;
  createdAt: string;
  before: unknown;
  after: unknown;
}

export interface PaymentDetail {
  order: {
    id: string;
    orderNumber: string;
    customerEmail: string;
    currency: string;
    totalCents: number;
    subtotalCents: number;
    shippingCents: number;
    status: string;
    financialStatus: string;
    paidAt: string | null;
    createdAt: string;
    disputeStatus: string | null;
    disputeReason: string | null;
    disputedAt: string | null;
    items: Array<{ title: string; storeSku: string; quantity: number; unitPriceCents: number }>;
  };
  refundable: RefundableView;
  stripe: StripeSide | null;
  stripeError: string | null;
  timeline: TimelineEntry[];
  auditTrail: AuditEntry[];
}

export interface DisputeRow {
  id: string;
  orderNumber: string;
  customerEmail: string;
  currency: string;
  amountCents: number;
  disputeStatus: string | null;
  disputeReason: string | null;
  disputedAt: string | null;
  paymentIntentId: string | null;
}
