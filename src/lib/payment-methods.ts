// ============================================================
// src/lib/payment-methods.ts
// ============================================================
// One place that knows every value bookings.payment_method can hold
// for an ONLINE payment, and how to name it for staff. Safe to import
// from both server and client code (no secrets, no SDKs).
//
// Omise methods are stored as 'omise_<source type>' (e.g.
// 'omise_promptpay'). Adding WeChat Pay / Alipay later = add the
// source type in src/lib/omise-server.ts (OMISE_SOURCES) and a label
// here; everything that checks isPaidOnline() picks it up.
// ============================================================

const OMISE_LABELS: Record<string, string> = {
  omise_promptpay: 'PromptPay',
  // omise_wechat_pay_mpm: 'WeChat Pay',
  // omise_alipayplus_mpm: 'Alipay',
};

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
