// ============================================================
// Which Omise QR methods are switched on  (client + server)
// ============================================================
// Controlled by one Vercel env var, so a method can be turned on the
// day Omise activates it on the account — no code change needed:
//
//   NEXT_PUBLIC_OMISE_QR_METHODS=promptpay,wechat_pay,alipay
//
// Empty / unset → the QR option is hidden on /book entirely.
// (Per Omise's approval email, WeChat Pay and Alipay+ need an extra
// 7–14 business days after the live account is approved.)
// ============================================================

export const OMISE_QR_METHOD_ORDER = ['promptpay', 'wechat_pay', 'alipay'] as const;
export type OmiseQrMethodKey = (typeof OMISE_QR_METHOD_ORDER)[number];

export const OMISE_QR_LABELS: Record<OmiseQrMethodKey, { label: string; hint: string }> = {
  promptpay: { label: 'PromptPay', hint: 'Scan with any Thai banking app' },
  wechat_pay: { label: 'WeChat Pay', hint: 'Scan with WeChat → Scan' },
  alipay: { label: 'Alipay', hint: 'Scan with Alipay (or another Alipay+ wallet)' },
};

export function enabledOmiseQrMethods(): OmiseQrMethodKey[] {
  const raw = process.env.NEXT_PUBLIC_OMISE_QR_METHODS || '';
  const wanted = raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return OMISE_QR_METHOD_ORDER.filter(m => wanted.includes(m));
}
