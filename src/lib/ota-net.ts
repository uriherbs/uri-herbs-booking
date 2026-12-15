// ============================================================
// src/lib/ota-net.ts — what each travel site (OTA) pays the shop
// ============================================================
// OTA booking emails rarely show the amount the shop will receive, and the
// list price in our own `packages` table is NOT that amount. This file
// keeps each platform's payout rule, taken from the platform's own
// paperwork, so a new OTA booking records the real net amount.
//
// Sources (Dec 2026):
//   Klook          — cost price = selling price less 25% (Klook BD email,
//                    9 Jan 2026; Klook price preview 20 Nov 2026: Tea
//                    Blending selling ฿920 → cost ฿690).
//   GetYourGuide   — 30% commission (monthly invoice, Nov 2026:
//                    bookings ฿23,748, commission ฿7,125).
//   KKday          — pays 85% of our price (monthly statements Oct and
//                    Nov 2026 match 85% of the bookings' list price).
//   Guidestination — pays 80% of the customer price (Guidestination email,
//                    2 Dec 2026: ฿736 for the ฿920 one-hour session).
//                    Its booking email also shows the exact net transfer,
//                    which is used whenever it is there.
//   Trip.com       — a fixed settlement price per product that we only
//                    have for one product, so the net is "unknown".
//
// Rates change: update this table when a platform changes its terms.
// Returning `null` means "unknown" — never fall back to the list price.
// ============================================================

import type { OtaPlatform } from './ota-email';

/** Share of the guest's price that the platform pays the shop, or null if unknown. */
export const OTA_NET_SHARE: Record<OtaPlatform, number | null> = {
  klook: 0.75,
  getyourguide: 0.70,
  kkday: 0.85,
  guidestination: 0.80,
  tripcom: null,
};

/** Reads a money amount like "THB 3,680.00" or "฿1,840". NaN when there is none. */
export function parseMoney(text?: string | null): number {
  if (!text) return NaN;
  const m = String(text).replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}

export interface OtaAmounts {
  /** What the guest paid on the platform (gross), whole baht. */
  grossThb: number;
  /** What the platform pays the shop, whole baht; null = unknown. */
  netThb: number | null;
}

/**
 * Works out gross and net for a new OTA booking.
 * `listTotalThb` is our own price × guests. `emailPrice` is what the OTA
 * email shows, if anything: GetYourGuide shows the guest's total ("฿3,340"),
 * Guidestination shows the exact net transfer ("net ฿1,472").
 */
export function otaAmounts(platform: OtaPlatform, listTotalThb: number, emailPrice?: string | null): OtaAmounts {
  const shown = parseMoney(emailPrice);
  const hasShown = Number.isFinite(shown) && shown > 0;
  const share = OTA_NET_SHARE[platform];

  // The email states the net transfer itself — that is the real amount.
  if (hasShown && /^\s*net\b/i.test(String(emailPrice))) {
    return { grossThb: Math.round(listTotalThb), netThb: Math.round(shown) };
  }
  const gross = Math.round(hasShown ? shown : listTotalThb);
  return { grossThb: gross, netThb: share == null ? null : Math.round(gross * share) };
}
