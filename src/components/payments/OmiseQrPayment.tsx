'use client';

// PromptPay (Thai QR) via Omise — shown inline under the "PromptPay"
// option in /book's Payment step. Shows the QR, the amount and a
// countdown, then polls our own server every few seconds; our server
// re-fetches the charge from Omise and confirms the booking only when
// Omise says 'successful'. OMISE_SECRET_KEY never reaches the browser.
//
// sourceType is the Omise source type: 'promptpay', 'wechat_pay_mpm'
// or 'alipayplus_mpm' (labels/hints in src/lib/omise-methods.ts).

import { useCallback, useEffect, useRef, useState } from 'react';
import { checkOmiseCharge, createOmiseQrCharge, type OmiseQrCharge } from '@/lib/payment-service';
import { PaymentErrorBox, PaymentLoadingBox } from './PaymentStatusBoxes';

const POLL_MS = 4000;

const C = {
  forest: '#2D4639', sage: '#6B8F71', barkLight: '#8A7668', sand: '#E8E2D8', white: '#FFFFFF', gold: '#A89068',
};

interface Props {
  bookingId: string;
  amountLabel: string;
  onSuccess: () => void;
  sourceType?: string;
  scanHint?: string;
  methodLabel?: string;
}

function fmtCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function OmiseQrPayment({ bookingId, amountLabel, onSuccess, sourceType = 'promptpay', scanHint = 'Scan with any Thai banking app', methodLabel = 'PromptPay' }: Props) {
  const [charge, setCharge] = useState<OmiseQrCharge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState<null | 'expired' | 'failed' | 'mismatch' | 'needs_staff'>(null);
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const doneRef = useRef(false);

  // Create (or re-use) the QR charge.
  useEffect(() => {
    let cancelled = false;
    setCharge(null); setError(null); setEnded(null);
    createOmiseQrCharge(bookingId, sourceType)
      .then((c) => {
        if (cancelled) return;
        if (c.status === 'confirmed') { doneRef.current = true; onSuccess(); return; }
        setCharge(c);
      })
      .catch((err) => { if (!cancelled) setError(err.message || "Couldn't create the QR code."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, sourceType, attempt]);

  // Countdown tick.
  useEffect(() => {
    if (!charge || ended) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [charge, ended]);

  // Poll the payment status through our server.
  const poll = useCallback(async () => {
    if (!charge || doneRef.current) return;
    const status = await checkOmiseCharge(bookingId, charge.chargeId).catch(() => 'pending');
    if (doneRef.current) return;
    if (status === 'confirmed') { doneRef.current = true; onSuccess(); return; }
    if (status === 'expired' || status === 'failed' || status === 'mismatch' || status === 'needs_staff') setEnded(status);
  }, [bookingId, charge, onSuccess]);

  useEffect(() => {
    if (!charge || ended) return;
    const t = setInterval(poll, POLL_MS);
    // Check right away when the customer comes back from their banking app.
    const onVisible = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [charge, ended, poll]);

  const msLeft = charge?.expiresAt ? new Date(charge.expiresAt).getTime() - now : 0;
  // The QR's own time ran out — do one last check (a payment could have
  // landed in the final seconds) and the poll will report 'expired'.
  useEffect(() => {
    if (charge && !ended && msLeft <= 0) poll();
  }, [charge, ended, msLeft <= 0, poll]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => { doneRef.current = false; setAttempt((a) => a + 1); };

  if (error) {
    return (
      <div style={{ marginTop: 12 }}>
        <PaymentErrorBox message={`${error} You can also choose another payment method above.`} />
        <RetryButton onClick={retry} label="Try again" />
      </div>
    );
  }
  if (!charge) return <PaymentLoadingBox label="Creating your QR code…" style={{ marginTop: 12 }} />;

  if (ended) {
    const msg =
      ended === 'expired' ? 'This QR code has expired and nothing was charged. Get a new QR code, or choose another payment method above.'
      : ended === 'failed' ? 'This payment did not go through and nothing was charged. Get a new QR code, or choose another payment method above.'
      : 'We received your payment but need to check it by hand. Please don’t pay again — we will contact you shortly by email.';
    return (
      <div style={{ marginTop: 12 }}>
        <PaymentErrorBox message={msg} />
        {(ended === 'expired' || ended === 'failed') && <RetryButton onClick={retry} label="Get a new QR code" />}
      </div>
    );
  }

  return (
    <div style={{
      marginTop: 12, background: C.white, border: `1.5px solid ${C.sand}`, borderRadius: 14,
      padding: '18px 16px', textAlign: 'center', fontFamily: "'DM Sans'",
    }}>
      <div style={{ fontFamily: "'Crimson Pro'", fontSize: 22, fontWeight: 700, color: C.forest }}>{amountLabel}</div>
      <div style={{ fontSize: 13, color: C.barkLight, marginTop: 2 }}>{scanHint}</div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={charge.qrUrl} alt={`${methodLabel} QR code`}
        style={{ display: 'block', width: '100%', maxWidth: 260, height: 'auto', margin: '14px auto 10px', background: C.white }}
      />
      <div style={{ fontSize: 13, color: msLeft < 120_000 ? C.gold : C.forest, fontWeight: 600 }}>
        QR code expires in {fmtCountdown(msLeft)}
      </div>
      <div style={{ fontSize: 12, color: C.barkLight, marginTop: 8, lineHeight: 1.5 }}>
        On your phone? Take a screenshot, then open it from your {methodLabel === 'PromptPay' ? <>banking app&rsquo;s</> : <>{methodLabel} app&rsquo;s</>} &ldquo;Scan&rdquo; screen.
        <br />This page updates by itself once you&rsquo;ve paid.
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, fontSize: 12.5, color: C.sage }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: C.sage, animation: 'omisePulse 1.4s ease-in-out infinite' }} />
        Waiting for payment…
      </div>
      <style>{`@keyframes omisePulse { 0%,100% { opacity: .25 } 50% { opacity: 1 } }`}</style>
    </div>
  );
}

function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} style={{
      width: '100%', marginTop: 10, padding: '13px 20px', borderRadius: 14, border: 'none',
      background: C.sage, color: C.white, fontFamily: "'DM Sans'", fontSize: 15, fontWeight: 700, cursor: 'pointer',
    }}>{label}</button>
  );
}
