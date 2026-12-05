// ============================================================
// Omise QR methods: which ones exist, their labels, and which are on.
// (Ported from PR #58.) Safe for client and server: no secrets.
// ============================================================
// Switched on per Vercel environment with one env var. It is read at
// RUNTIME by /api/payments/omise/config, so no rebuild is needed:
//
//   OMISE_QR_METHODS=promptpay,wechat_pay,alipay
//
// Unset → "promptpay" only (what Preview has run since 4 Dec).
// Turn on wechat_pay / alipay only once Omise has activated them on the
// account (Omise: 7–14 business days after approval).
// ============================================================

export const OMISE_QR_METHOD_ORDER = ['promptpay', 'wechat_pay', 'alipay'] as const;
export type OmiseQrMethodKey = (typeof OMISE_QR_METHOD_ORDER)[number];

export const OMISE_QR_METHODS: Record<OmiseQrMethodKey, {
  label: string;
  sublabel: string;
  hint: string;          // shown under the QR code
  sourceType: string;    // Omise source[type] (key of OMISE_SOURCES)
}> = {
  promptpay: { label: 'PromptPay', sublabel: 'Thai QR', hint: 'Scan with any Thai banking app', sourceType: 'promptpay' },
  wechat_pay: { label: 'WeChat Pay', sublabel: 'QR', hint: 'Open WeChat → Scan', sourceType: 'wechat_pay_mpm' },
  alipay: { label: 'Alipay', sublabel: 'Alipay+ QR', hint: 'Scan with Alipay (or another Alipay+ wallet)', sourceType: 'alipayplus_mpm' },
};

export function isOmiseQrMethodKey(k: unknown): k is OmiseQrMethodKey {
  return typeof k === 'string' && (OMISE_QR_METHOD_ORDER as readonly string[]).includes(k);
}

// Server-side (runtime) list of switched-on methods.
export function enabledOmiseQrMethods(): OmiseQrMethodKey[] {
  const raw = process.env.OMISE_QR_METHODS ?? process.env.NEXT_PUBLIC_OMISE_QR_METHODS ?? 'promptpay';
  const wanted = raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return OMISE_QR_METHOD_ORDER.filter(m => wanted.includes(m));
}
