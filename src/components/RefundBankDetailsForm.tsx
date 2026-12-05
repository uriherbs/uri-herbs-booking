'use client';

// Bank-details form for PromptPay refunds (Omise can't refund PromptPay,
// so the shop sends the refund by bank transfer). Used on /cancel/[token]
// right after a PromptPay cancellation, and on /refund-details/[token]
// (linked from the cancellation email). Posts to
// /api/bookings/refund-details, which emails the shop and stores nothing.

import { useState } from 'react';
import { C, FONT_BODY } from '@/lib/theme';

const ERRORS: Record<string, string> = {
  invalid_details: 'Please fill in the bank name, account name and a valid account number (digits only).',
  not_eligible: 'This booking isn’t waiting for a PromptPay refund. Please contact us if you think this is wrong.',
  not_found: "We couldn't find this booking. Please use the link in your email, or contact us.",
  rate_limited: 'Too many tries. Please wait a little, or reply to your cancellation email instead.',
  send_failed: 'Something went wrong. Please try again, or reply to your cancellation email with your bank details.',
};

export function RefundBankDetailsForm({ token }: { token: string }) {
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await fetch('/api/bookings/refund-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, bank_name: bankName, account_name: accountName, account_number: accountNumber, note }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error || 'send_failed');
      else { setSentTo(j.masked_account || ''); setAccountNumber(''); }
    } catch {
      setError('send_failed');
    } finally {
      setBusy(false);
    }
  };

  const box: React.CSSProperties = {
    fontFamily: FONT_BODY, fontSize: 14, color: C.bark, lineHeight: 1.6,
    background: '#FFF8E8', border: '1px solid #EADBB5', borderRadius: 12, padding: '14px 16px', marginTop: 16,
  };
  const input: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', marginTop: 4, padding: '11px 13px',
    fontFamily: FONT_BODY, fontSize: 15, color: C.forest, border: `1.5px solid ${C.sand}`, borderRadius: 10, background: C.white,
  };
  const lbl: React.CSSProperties = { display: 'block', marginTop: 12, fontFamily: FONT_BODY, fontSize: 13, fontWeight: 600, color: C.forest };

  if (sentTo !== null) {
    return (
      <div style={box}>
        Thank you, we received your bank details{sentTo ? ` (account ${sentTo})` : ''}. We will send your refund by bank transfer
        and email you a confirmation.
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={box}>
      <strong>PromptPay payments are refunded by bank transfer.</strong> Please tell us where to send your refund.
      We use these details only for this transfer and don&rsquo;t store them on our website.
      <label style={lbl} htmlFor="rb-bank">Bank name</label>
      <input id="rb-bank" style={input} value={bankName} onChange={(e) => setBankName(e.target.value)} maxLength={80} placeholder="e.g. Kasikorn Bank" required autoComplete="off" />
      <label style={lbl} htmlFor="rb-name">Account name</label>
      <input id="rb-name" style={input} value={accountName} onChange={(e) => setAccountName(e.target.value)} maxLength={120} placeholder="Name on the account" required autoComplete="off" />
      <label style={lbl} htmlFor="rb-number">Account number</label>
      <input id="rb-number" style={input} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} maxLength={40} inputMode="numeric" placeholder="Digits only" required autoComplete="off" />
      <label style={lbl} htmlFor="rb-note">Note (optional)</label>
      <input id="rb-note" style={input} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. PromptPay ID instead, or anything we should know" autoComplete="off" />
      {error && <div style={{ color: '#B5533C', fontSize: 13, marginTop: 10 }}>{ERRORS[error] || ERRORS.send_failed}</div>}
      <button type="submit" disabled={busy} style={{
        width: '100%', marginTop: 14, padding: '13px 20px', borderRadius: 999, border: 'none',
        background: busy ? C.barkLight : C.forest, color: C.white, fontFamily: FONT_BODY, fontSize: 15, fontWeight: 700,
        cursor: busy ? 'default' : 'pointer',
      }}>{busy ? 'Sending…' : 'Send bank details'}</button>
      <div style={{ fontSize: 12.5, color: C.barkLight, marginTop: 10 }}>
        Prefer email? Just reply to your cancellation email with your bank name, account name and account number.
      </div>
    </form>
  );
}
