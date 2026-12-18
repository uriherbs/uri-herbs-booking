'use client';

// ============================================================
// src/components/landing/LeadLandingPage.tsx
// ============================================================
// Template for every lead-collection landing page (one per workshop,
// owner request 2026-11-04). All copy comes from a LandingPageConfig
// in src/lib/landing-pages.ts — this file holds only layout + form.
//
// v2 (owner 2026-12-18): one calm page with one job, collecting emails.
//   1. Hero: full-width photo, headline + subline + the form above the fold
//   2. A 9:16 welcome-video spot (config.welcomeVideoId; "coming soon" until set)
//   3. Three small tiles
//   4. Footer line
// Form: name, email, WeChat ID (optional), consent, one button. The signup
// API and the gift email are unchanged; the gift (videos, PDF, code) still
// replaces the form on screen once it is sent.
// ============================================================

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { REDNOTE, type LandingPageConfig } from '@/lib/landing-pages';
import { EMAIL_RE, suggestEmail } from '@/lib/email-typos';
import { C, FONT_DISPLAY, FONT_BODY, FONT_IMPORT } from '@/lib/theme';
import YouTubeLite from '@/app/tea-recipes/full/YouTubeLite';

const CONSENT_TEXT =
  'Send me the recipes and occasional news and offers from Uri Herbs Workshop. I can unsubscribe at any time.';

type Status = 'idle' | 'sending' | 'done';
type GiftData = {
  recipesUrl: string;
  pdfUrl: string;
  coupon: { code: string; percent: number; forFriend: boolean; validUntil: string; line: string } | null;
};

const TILE_ICONS = ['🍵', '🌿', '▶'];
const SHOW_VIDEO_PLACEHOLDER = false; // true = show the "video coming soon" box while there is no video

export default function LeadLandingPage({ config }: { config: LandingPageConfig }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wechat, setWechat] = useState('');
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState('');
  const [gift, setGift] = useState<GiftData | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false); // guest kept an address we flagged as a possible typo
  const typoHint = !confirmEmail ? suggestEmail(email.trim()) : null;

  // ?src=event-nov26&utm_source=... from the QR code / link.
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const t: Record<string, string> = {};
      for (const k of ['src', 'utm_source', 'utm_medium', 'utm_campaign']) {
        const v = q.get(k);
        if (v) t[k] = v.slice(0, 80);
      }
      setTracking(t);
    } catch { /* ignore */ }
  }, []);

  const bookHref = `${config.bookUrl}?utm_source=landing&utm_medium=web&utm_campaign=${config.slug}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Please enter your name.');
    if (!EMAIL_RE.test(email.trim())) return setError('Please enter a valid email address.');
    if (!consent) return setError('Please tick the box so we can send you the recipes.');
    setStatus('sending');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          landing: config.slug, name, email, wechat, consent, consentText: CONSENT_TEXT, company, confirmEmail, ...tracking,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setSentTo(data.email || email.trim().toLowerCase());
      setGift(data.gift || null);
      setStatus('done');
      document.getElementById('lp-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err: any) {
      setError(err.message);
      setStatus('idle');
    }
  }

  return (
    <main style={{ background: C.parchment, minHeight: '100vh', fontFamily: FONT_BODY, color: C.forest }}>
      <style>{`${FONT_IMPORT}
        .lp-wrap { max-width: 1040px; margin: 0 auto; padding: 0 16px; box-sizing: border-box; }
        .lp-hero {
          position: relative; background-color: #8a6a4a;
          background-image: linear-gradient(180deg, rgba(24,38,30,0.62) 0%, rgba(24,38,30,0.30) 26%, rgba(24,38,30,0) 46%), url(${config.heroImage});
          background-size: cover; background-position: center bottom;
          padding: 14px 0 min(46vw, 260px);
        }
        .lp-hero-inner { display: grid; gap: 16px; max-width: 460px; }
        .lp-h1 { font-family: ${FONT_DISPLAY}; font-size: clamp(30px, 8.2vw, 50px); line-height: 1.06; margin: 0; color: #fff; text-wrap: balance; text-shadow: 0 2px 18px rgba(0,0,0,0.35); }
        .lp-sub { font-size: 17px; line-height: 1.5; margin: 8px 0 0; color: rgba(255,255,255,0.95); text-shadow: 0 1px 10px rgba(0,0,0,0.4); }
        @media (min-width: 900px) {
          .lp-hero { padding: 28px 0 72px; min-height: 92vh; background-position: center 78%; box-sizing: border-box;
            background-image: linear-gradient(90deg, rgba(24,38,30,0) 28%, rgba(24,38,30,0.62) 55%, rgba(24,38,30,0.7) 100%), url(${config.heroImage}); }
          .lp-hero-inner { margin-left: auto; }
        }
        .lp-badge { position: absolute; top: 8px; right: 12px; z-index: 2; width: 70px; height: 70px; border-radius: 50%;
          background: #F8F1E2; color: ${C.forest}; display: grid; place-content: center; text-align: center; transform: rotate(-10deg);
          box-shadow: 0 6px 18px rgba(0,0,0,0.25), inset 0 0 0 3px #F8F1E2, inset 0 0 0 4.5px ${C.forest}; line-height: 1; pointer-events: none; }
        .lp-badge b { font-family: ${FONT_DISPLAY}; font-size: 21px; letter-spacing: 1.5px; }
        .lp-badge span { font-size: 10.5px; font-weight: 700; margin-top: 3px; }
        @media (min-width: 900px) {
          .lp-badge { top: 44px; right: max(28px, calc((100vw - 1040px) / 2 - 120px)); width: 112px; height: 112px; }
          .lp-badge b { font-size: 34px; } .lp-badge span { font-size: 15px; margin-top: 5px; }
        }
        /* 2. room under the form so the floating WhatsApp button (bottom-right) covers nothing */
        .lp-card { padding: 18px 16px 72px; }
        @media (min-width: 900px) { .lp-card { padding: 20px 18px 22px; } }
        .lp-input { width: 100%; padding: 12px 14px; border-radius: 12px; border: 1.5px solid ${C.sand}; font-family: ${FONT_BODY}; font-size: 16px; color: ${C.forest}; background: #fff; outline: none; box-sizing: border-box; }
        .lp-input:focus { border-color: ${C.sage}; box-shadow: 0 0 0 3px ${C.sageLight}; }
        .lp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 16px 22px; border-radius: 999px; border: none; font-family: ${FONT_BODY}; font-size: 16.5px; font-weight: 700; cursor: pointer; text-decoration: none; box-sizing: border-box; }
        .lp-btn:focus-visible, .lp-input:focus-visible { outline: 3px solid ${C.gold}; outline-offset: 2px; }
        .lp-tiles { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .lp-tile { background: ${C.white}; border: 1px solid ${C.sand}; border-radius: 16px; padding: 16px 8px; text-align: center; display: grid; gap: 6px; font-size: 14px; font-weight: 600; line-height: 1.3; }
      `}</style>

      {/* 1. Hero: photo, headline, form */}
      <section className="lp-hero">
        <div className="lp-badge" aria-hidden><b>FREE</b><span>13 recipes</span></div>
        <div className="lp-wrap">
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none', color: '#fff', marginBottom: 16 }}>
            <img src="/uri-herbs-logo.jpg" alt="" width={34} height={34} style={{ borderRadius: '50%' }} />
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, textShadow: '0 1px 8px rgba(0,0,0,0.4)' }}>Uri Herbs Workshop</span>
          </Link>
          <div className="lp-hero-inner">
            <div>
              <h1 className="lp-h1">{config.title}</h1>
              <p className="lp-sub">{config.subtitle}</p>
            </div>

            <div id="lp-card" className="lp-card" style={{ background: 'rgba(255,255,255,0.96)', borderRadius: 20, boxShadow: '0 14px 40px rgba(20,30,24,0.25)', scrollMarginTop: 16 }}>
              {(tracking.src || '').toLowerCase().startsWith('shop-cn') && <RedNoteBox />}
              {status === 'done' ? (
                <Gift
                  config={config}
                  bookHref={bookHref}
                  firstName={name.trim().split(/\s+/)[0]}
                  sentTo={sentTo}
                  gift={gift}
                  onFix={() => { setStatus('idle'); setConfirmEmail(false); setTimeout(() => document.getElementById('lp-email')?.focus(), 50); }}
                />
              ) : (
                <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 11 }}>
                  <Field label="Your name" id="lp-name">
                    <input id="lp-name" className="lp-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  </Field>
                  <Field label="Email" id="lp-email">
                    <input id="lp-email" className="lp-input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setConfirmEmail(false); }} />
                    {typoHint && (
                      <div style={{ fontSize: 13.5, marginTop: 6, color: C.bark }}>
                        Did you mean{' '}
                        <button type="button" onClick={() => setEmail(typoHint)} style={{ background: 'none', border: 'none', padding: 0, color: C.sageDark, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: 13.5 }}>{typoHint}</button>
                        ?{' '}
                        <button type="button" onClick={() => setConfirmEmail(true)} style={{ background: 'none', border: 'none', padding: 0, color: C.barkLight, textDecoration: 'underline', cursor: 'pointer', fontSize: 12.5 }}>No, mine is correct</button>
                      </div>
                    )}
                  </Field>
                  <Field label="WeChat ID (optional)" id="lp-wechat">
                    <input id="lp-wechat" className="lp-input" autoComplete="off" autoCapitalize="off" value={wechat} onChange={(e) => setWechat(e.target.value)} />
                  </Field>
                  {/* Honeypot — hidden from people, bots fill it */}
                  <input type="text" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} aria-hidden style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />

                  <label htmlFor="lp-consent" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.45, color: C.bark, cursor: 'pointer' }}>
                    <input id="lp-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, accentColor: C.sageDark, flexShrink: 0 }} />
                    <span>{CONSENT_TEXT} <Link href="/privacy" style={{ color: C.sageDark }}>Privacy policy</Link></span>
                  </label>

                  {error && (
                    <div role="alert" style={{ background: '#FCEAE6', color: '#9A4F43', borderRadius: 10, padding: '10px 12px', fontSize: 14 }}>{error}</div>
                  )}

                  <button type="submit" className="lp-btn" disabled={status === 'sending'} style={{ background: C.forest, color: C.white, opacity: status === 'sending' ? 0.7 : 1 }}>
                    {status === 'sending' ? 'Sending…' : 'Get the recipes'}
                  </button>
                  <p style={{ margin: '0 auto', maxWidth: 250, fontSize: 13, lineHeight: 1.45, color: C.barkLight, textAlign: 'center' }}>
                    Already signed up? Enter your email to open the recipes again.
                  </p>
                </form>
              )}
              <ShareButton />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Welcome video (vertical 9:16, Mali). Click-to-load: only a thumbnail until tapped,
            then the youtube-nocookie player. Without a video id the section is hidden
            (or shows "coming soon" when SHOW_VIDEO_PLACEHOLDER is true). */}
      {(config.welcomeVideoId || SHOW_VIDEO_PLACEHOLDER) && (
      <section className="lp-wrap" style={{ paddingTop: 36, paddingBottom: 8 }}>
        <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, textAlign: 'center', margin: '0 0 14px', color: C.forest }}>A short welcome from Mali</h2>
        <div style={{ maxWidth: 300, margin: '0 auto' }}>
          {config.welcomeVideoId ? (
            <YouTubeLite id={config.welcomeVideoId} title="A short welcome from Mali" maxWidth={300} />
          ) : (
            <div style={{ aspectRatio: '9/16', borderRadius: 18, background: C.sageLight, border: `1px solid ${C.sand}`, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 20, color: C.bark }}>
              <div>
                <div style={{ fontSize: 34 }} aria-hidden>🎬</div>
                <div style={{ fontSize: 15, marginTop: 6 }}>Video coming soon</div>
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* 3. Tiles */}
      <section className="lp-wrap" style={{ paddingTop: 36, paddingBottom: 36, maxWidth: 560 }}>
        <ul className="lp-tiles">
          {config.tiles.map((t, i) => (
            <li key={t} className="lp-tile">
              <span aria-hidden style={{ fontSize: 22, color: C.sageDark }}>{TILE_ICONS[i] || '🌿'}</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Footer */}
      <footer className="lp-wrap" style={{ paddingBottom: 40, textAlign: 'center' }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontStyle: 'italic', color: C.sageDark }}>{config.footerLine}</div>
        <Link href="/" style={{ display: 'inline-block', marginTop: 10, fontSize: 13, color: C.barkLight }}>uriherbs.com</Link>
      </footer>
    </main>
  );
}

// "Share with a friend" (owner 2026-12-18). Phones: the system share sheet
// (Web Share API). Desktop, or no share support: copy the link instead.
const SHARE = {
  url: 'https://www.uriherbs.com/tea-recipes',
  title: 'Free Thai Herbal Tea Recipes',
  text: '13 free recipes from Uri Herbs Workshop in Chiang Mai',
};

function ShareButton() {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(SHARE.url);
    } catch {
      // Older browsers / no clipboard permission: select-and-copy fallback.
      const t = document.createElement('textarea');
      t.value = SHARE.url;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(t);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function share() {
    const isPhone = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    if (isPhone && typeof navigator.share === 'function') {
      try {
        await navigator.share(SHARE);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // guest closed the share sheet
      }
    }
    await copyLink();
  }

  return (
    <div style={{ textAlign: 'center', marginTop: 12 }}>
      <button
        type="button"
        onClick={share}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 7, background: 'none', border: `1.5px solid ${C.sand}`,
          borderRadius: 999, padding: '7px 14px', fontFamily: FONT_BODY, fontSize: 13.5, fontWeight: 600, color: C.sageDark, cursor: 'pointer',
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
          <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
        </svg>
        {copied ? 'Link copied' : 'Share with a friend'}
      </button>
      <span role="status" aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {copied ? 'Link copied' : ''}
      </span>
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', fontSize: 13, fontWeight: 600, color: C.bark, marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  );
}

function Gift({ config, bookHref, firstName, sentTo, gift, onFix }: { config: LandingPageConfig; bookHref: string; firstName: string; sentTo: string; gift: GiftData | null; onFix: () => void }) {
  const recipesUrl = gift?.recipesUrl || config.recipesPageUrl;
  const pdfUrl = gift?.pdfUrl || config.pdfUrl;
  const coupon = gift?.coupon || null;
  const bookWithCode = coupon ? `${config.bookUrl}?code=${encodeURIComponent(coupon.code)}&utm_source=landing&utm_medium=web&utm_campaign=${config.slug}` : bookHref;
  const until = coupon ? new Date(`${coupon.validUntil}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return (
    <div style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
      <div style={{ fontSize: 34 }} aria-hidden>🌿</div>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 28, margin: 0 }}>Thank you{firstName ? `, ${firstName}` : ''}!</h2>
      <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.5, color: C.bark }}>Your {config.recipes.length} tea recipes are ready.</p>
      <Link href={recipesUrl} className="lp-btn" style={{ background: C.forest, color: C.white }}>▶ Watch the {config.recipes.length} tea videos</Link>
      <a href={pdfUrl} download className="lp-btn" style={{ background: 'transparent', color: C.forest, border: `1.5px solid ${C.forest}` }}>⬇ Download the recipe book (PDF)</a>
      {coupon && (
        <div style={{ background: C.parchment, border: `1.5px dashed ${C.gold}`, borderRadius: 16, padding: '14px 12px', display: 'grid', gap: 4 }}>
          <span style={{ fontSize: 14, color: C.bark }}>{coupon.forFriend ? `A ${coupon.percent}% code for a friend` : `Your ${coupon.percent}% workshop code`}</span>
          <span style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, letterSpacing: 2, color: C.forest }}>{coupon.code}</span>
          <span style={{ fontSize: 12.5, color: C.barkLight }}>One use · valid until {until}</span>
        </div>
      )}
      <Link href={bookWithCode} className="lp-btn" style={{ background: C.sageLight, color: C.forest }}>{coupon && !coupon.forFriend ? 'Book with my code' : 'See our workshops'}</Link>
      <p style={{ margin: '4px 0 0', fontSize: 13.5, color: C.barkLight, lineHeight: 1.5 }}>
        We also sent everything to <strong style={{ wordBreak: 'break-all' }}>{sentTo}</strong>{' '}
        <button type="button" onClick={onFix} style={{ background: 'none', border: 'none', color: C.sageDark, textDecoration: 'underline', cursor: 'pointer', fontSize: 13.5, padding: 0 }}>(wrong email?)</button>
      </p>
    </div>
  );
}

/** Chinese guests in the shop (?src=shop-cn): share on RedNote, tag us, get a small gift. */
function RedNoteBox() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(REDNOTE.id); setCopied(true); } catch { /* ignore */ }
  };
  return (
    <div lang="zh-CN" style={{ background: '#FFF4F4', border: '1px solid #F3C9C9', borderRadius: 16, padding: '16px 16px', marginBottom: 18, color: C.bark, fontSize: 15, lineHeight: 1.6 }}>
      <div style={{ fontWeight: 700, fontSize: 17, color: '#C0392B', marginBottom: 6 }}>🎁 小红书分享礼</div>
      <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
        <li>在小红书发一篇笔记，分享你今天的手作体验（照片或视频都可以）</li>
        <li>标记 <strong>@{REDNOTE.name}</strong></li>
        <li>把笔记给我们的工作人员看，即可领取一份小礼物 🌿</li>
      </ol>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <span>小红书号：<strong>{REDNOTE.id}</strong></span>
        <button type="button" onClick={copy} style={{ border: '1px solid #C0392B', background: C.white, color: '#C0392B', borderRadius: 999, padding: '4px 12px', fontSize: 13, cursor: 'pointer' }}>
          {copied ? '已复制 ✓' : '复制'}
        </button>
      </div>
      <div style={{ marginTop: 10, fontSize: 14 }}>下面留下邮箱，我们会把 13 款泰式草本茶配方和一张送给朋友的 9 折优惠码发给你。</div>
    </div>
  );
}
