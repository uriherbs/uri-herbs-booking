'use client';

// QR payment panel — mounted inline under the "Scan to pay" option in
// /book's Payment step. The customer picks PromptPay / WeChat Pay /
// Alipay (only the ones switched on via NEXT_PUBLIC_OMISE_QR_METHODS),
// we show Omise's QR, and poll our /status route every few seconds.
// The server confirms the booking itself the moment Omise reports the
// charge as paid; onSuccess only fires after the server says so.

import { useCallback, useEffect, useRef, useState } from 'react';
import { createOmiseQrCharge, getOmiseQrStatus, type OmiseQrCharge } from '@/lib/payment-service';
import { enabledOmiseQrMethods, OMISE_QR_LABELS, type OmiseQrMethodKey } from '@/lib/omise-methods';
import { PaymentErrorBox, PaymentLoadingBox } from './PaymentStatusBoxes';

const C = {
  forest: '#2D4639',
  sage: '#6B8F71',
  sageLight: '#EEF3EC',
  sand: '#E8E2D8',
  barkLight: '#8A7668',
  white: '#FFFFFF',
  mist: '#F0EDE6',
};

const POLL_MS = 4000;

interface Props {
  bookingId: string;
  amountLabel: string;
  onSuccess: () => void;
}

export function OmiseQrPayment({ bookingId, amountLabel, onSuccess }: Props) {
  const methods = enabledOmiseQrMethods();
  const [method, setMethod] = useState<OmiseQrMethodKey>(methods[0]);
  const [charge, setCharge] = useState<OmiseQrCharge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const doneRef = useRef(false);

  const generate = useCallback(async (m: OmiseQrMethodKey) => {
    setCharge(null);
    setError(null);
    setExpired(false);
    setImgFailed(false);
    try {
      setCharge(await createOmiseQrCharge(bookingId, m));
    } catch (err: any) {
      setError(err?.message || "Couldn't create the QR code.");
    }
  }, [bookingId]);

  // New QR whenever the method changes (the server expires the old one).
  useEffect(() => {
    if (method) generate(method);
  }, [method, generate]);

  // Poll for payment.
  useEffect(() => {
    if (!charge || expired) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const status = await getOmiseQrStatus(bookingId, charge.chargeId);
        if (cancelled || doneRef.current) return;
        if (status === 'successful') {
          doneRef.current = true;
          onSuccess();
        } else if (status === 'expired') {
          setExpired(true);
        } else if (status === 'failed') {
          setError('This payment did not go through, and you have not been charged. Tap "New QR code" to try again.');
          setExpired(true);
        } else if (status === 'paid_unconfirmed') {
          setError("We received your payment but couldn't confirm the booking automatically. Please message us on WhatsApp with your booking reference — we'll sort it out right away.");
          setExpired(true);
        }
      } catch {
        // Network hiccup — keep polling.
      }
    };
    const id = setInterval(tick, POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
  }, [charge, expired, bookingId, onSuccess]);

  // Countdown to the QR's expiry.
  useEffect(() => {
    if (!charge?.expiresAt) return;
    const end = new Date(charge.expiresAt).getTime();
    const update = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setSecondsLeft(s);
      if (s === 0) setExpired(true);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [charge?.expiresAt]);

  if (methods.length === 0) return null;

  const mmss = secondsLeft == null ? '' : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <div style={{ marginTop: 12 }}>
      {methods.length > 1 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {methods.map(m => {
            const on = m === method;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                style={{
                  flex: 1, padding: '10px 6px', borderRadius: 10, cursor: 'pointer',
                  border: on ? `2px solid ${C.sage}` : `1.5px solid ${C.sand}`,
                  background: on ? C.sageLight : C.white,
                  fontFamily: "'DM Sans'", fontSize: 13.5, fontWeight: 700, color: C.forest,
                }}
              >
                {OMISE_QR_LABELS[m].label}
              </button>
            );
          })}
        </div>
      )}

      {error && <PaymentErrorBox message={error} style={{ marginBottom: 10 }} />}

      {!charge && !error && <PaymentLoadingBox label="Creating your QR code…" />}

      {charge && !expired && (
        <div style={{
          background: C.white, border: `1.5px solid ${C.sand}`, borderRadius: 14,
          padding: '16px 14px', textAlign: 'center', fontFamily: "'DM Sans'",
        }}>
          <div style={{ fontSize: 13, color: C.barkLight }}>{OMISE_QR_LABELS[method].hint}</div>
          <div style={{ fontFamily: "'Crimson Pro'", fontSize: 22, fontWeight: 700, color: C.forest, marginTop: 4 }}>
            {amountLabel}
          </div>
          {imgFailed ? (
            <PaymentErrorBox message="The QR image didn't load. Tap “New QR code” below." style={{ marginTop: 10 }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={charge.qrUrl}
              alt={`${OMISE_QR_LABELS[method].label} QR code for ${amountLabel}`}
              onError={() => setImgFailed(true)}
              style={{ width: 240, maxWidth: '100%', height: 'auto', margin: '12px auto 6px', display: 'block' }}
            />
          )}
          <div style={{ fontSize: 12.5, color: C.barkLight, lineHeight: 1.5 }}>
            On a phone? Take a screenshot, then open it from your app's QR scanner.
          </div>
          <div style={{
            marginTop: 10, padding: '8px 10px', borderRadius: 8, background: C.mist,
            fontSize: 12.5, color: C.forest,
          }}>
            Waiting for payment… this page updates by itself{mmss ? ` · code expires in ${mmss}` : ''}
          </div>
        </div>
      )}

      {(expired || imgFailed || (error && !charge)) && (
        <button
          type="button"
          onClick={() => generate(method)}
          style={{
            width: '100%', marginTop: 10, padding: '13px 20px', borderRadius: 14, border: 'none',
            background: C.sage, color: C.white, fontFamily: "'DM Sans'", fontSize: 15, fontWeight: 700, cursor: 'pointer',
          }}
        >
          New QR code
        </button>
      )}
    </div>
  );
}
