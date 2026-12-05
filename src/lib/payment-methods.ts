// ============================================================
// src/lib/payment-methods.ts
// ============================================================
// One place that knows every value bookings.payment_method can hold
// for an ONLINE payment, and how to name it for staff. Safe to import
// from both server and client code (no secrets, no SDKs).
//
// Omise methods are stored as 'omise_<source type>':
// 'omise_promptpay', 'omise_wechat_pay_mpm', 'omise_alipayplus_mpm'.
//
// REFUNDS (Omise email, 5 Dec 2026):
//   - PromptPay: CANNOT be refunded through Omise (dashboard or API).
//     Refund by bank transfer outside Omise.
//   - WeChat Pay MPM: refund in Omise, up to 90 days.
//   - Alipay+ MPM: void same day until 16:15 UTC, refund up to 1 year.
//   - Omise fee + VAT only come back on a same-day void.
// ============================================================

const OMISE_LABELS: Record<string, string> = {
  omise_promptpay: 'PromptPay',
  omise_wechat_pay_mpm: 'WeChat Pay',
  omise_alipayplus_mpm: 'Alipay',
};

// PromptPay is refunded by bank transfer (never through Omise).
export function isPromptPay(m: string | null | undefined): boolean {
  return m === 'omise_promptpay';
}

// Customer-facing: how a refund reaches them.
export function customerRefundRoute(m: string | null | undefined): string {
  return isPromptPay(m)
    ? 'by bank transfer (PromptPay payments can’t be refunded to the QR)'
    : 'to your original payment method';
}

// Owner-facing: exactly where to do the refund.
export function ownerRefundInstruction(m: string | null | undefined): string {
  if (isPromptPay(m)) return 'PromptPay — refund by bank transfer, not in Omise. The customer has been asked for their bank details (they arrive in a separate email).';
  if (m === 'omise_wechat_pay_mpm') return 'WeChat Pay — refund in the Omise dashboard (possible up to 90 days after payment).';
  if (m === 'omise_alipayplus_mpm') return 'Alipay — refund in the Omise dashboard (same-day void until 23:15 Thai time gets the Omise fee back; refunds up to 1 year).';
  if (isOmiseMethod(m)) return 'Refund in the Omise dashboard.';
  if (m === 'paypal') return 'Refund in the PayPal dashboard.';
  return 'Refund in the Stripe dashboard.';
}

export function isOmiseMethod(m: string | null | undefined): boolean {
  return typeof m === 'string' && m.startsWith('omise_');
}

export function isPaidOnline(m: string | null | undefined): boolean {
  return m === 'stripe' || m === 'paypal' || isOmiseMethod(m);
}

// Short human label: "card", "PayPal", "PromptPay", …
export function paymentMethodLabel(m: string | null | undefined): string {
  if (m === 'stripe') return 'card';
  if (m === 'paypal') return 'PayPal';
  if (m === 'transfer') return 'bank transfer';
  if (m && OMISE_LABELS[m]) return OMISE_LABELS[m];
  if (isOmiseMethod(m)) return String(m).replace(/^omise_/, '');
  return m || 'paid';
}

// Which dashboard a refund is done in.
export function paymentProviderName(m: string | null | undefined): string {
  if (m === 'paypal') return 'PayPal';
  if (isOmiseMethod(m)) return 'Omise';
  return 'Stripe';
}
