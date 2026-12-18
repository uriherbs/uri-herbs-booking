'use client';

// Client side of /health-form. One scrolling page, big tap targets for
// phones. "Yes" opens a short optional details box. After sending, the
// guest sees a summary to show the instructor: green when nothing was
// reported, amber with the list when something was.

import { useEffect, useState } from 'react';
import { C, FONT_DISPLAY, FONT_BODY, FONT_IMPORT } from '@/lib/theme';
import {
  HEALTH_FORM_TEXT, LANGS, INGREDIENTS, HEARD_FROM, type Lang, type IngredientKey, type HeardFromKey,
} from '@/lib/health-form-content';

type YesNo = boolean | null;

function bangkokToday() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'en';
  const l = (navigator.language || '').toLowerCase();
  if (l.startsWith('zh')) return 'zh';
  if (l.startsWith('th')) return 'th';
  return 'en';
}

export default function HealthForm() {
  const [lang, setLang] = useState<Lang>('en');
  // Language and today's date are set in the browser: the page is
  // prerendered at build time, so neither can be baked into the HTML.
  useEffect(() => {
    setLang(detectLang());
    setWorkshopDate(bangkokToday());
  }, []);
  const t = HEALTH_FORM_TEXT[lang];

  const [workshopDate, setWorkshopDate] = useState('');
  const [medical, setMedical] = useState<YesNo>(null);
  const [medicalDetails, setMedicalDetails] = useState('');
  const [blood, setBlood] = useState<YesNo>(null);
  const [bloodDetails, setBloodDetails] = useState('');
  const [allergies, setAllergies] = useState<YesNo>(null);
  const [allergyDetails, setAllergyDetails] = useState('');
  const [ingredientSensitivity, setIngredientSensitivity] = useState<YesNo>(null);
  const [ingredients, setIngredients] = useState<IngredientKey[]>([]);
  const [ingredientDetails, setIngredientDetails] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [heardFrom, setHeardFrom] = useState<HeardFromKey | ''>('');
  const [waiver, setWaiver] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const toggleIngredient = (k: IngredientKey) =>
    setIngredients((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if ([medical, blood, allergies, ingredientSensitivity].some((v) => v === null)) return setError(t.errAnswerAll);
    if (!name.trim()) return setError(t.errName);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError(t.errEmail);
    if (!waiver) return setError(t.errWaiver);
    setSending(true);
    try {
      const res = await fetch('/api/health-form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang, workshopDate, medical, medicalDetails, blood, bloodDetails, allergies, allergyDetails,
          ingredientSensitivity, ingredients, ingredientDetails, name, age, country, phone, email, heardFrom,
          waiver, newsletter, company,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t.errServer);
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err: any) {
      setError(err?.message || t.errServer);
    } finally {
      setSending(false);
    }
  }

  const flags: string[] = [];
  if (medical) flags.push(t.flagMedical + (medicalDetails.trim() ? `: ${medicalDetails.trim()}` : ''));
  if (blood) flags.push(t.flagBlood + (bloodDetails.trim() ? `: ${bloodDetails.trim()}` : ''));
  if (allergies) flags.push(t.flagAllergies + (allergyDetails.trim() ? `: ${allergyDetails.trim()}` : ''));
  if (ingredientSensitivity) {
    const parts = [...ingredients.map((k) => t.ingredientLabels[k]), ingredientDetails.trim()].filter(Boolean);
    flags.push(t.flagIngredients + (parts.length ? `: ${parts.join(', ')}` : ''));
  }

  return (
    <main style={{ background: C.parchment, color: C.forest, fontFamily: FONT_BODY, minHeight: '100vh' }}>
      <style>{`${FONT_IMPORT}
        .hf-wrap { max-width: 640px; margin: 0 auto; padding: 20px 16px 48px; }
        .hf-card { background: ${C.white}; border: 1px solid ${C.sand}; border-radius: 16px; padding: 18px; margin-bottom: 14px; }
        .hf-q { font-size: 17px; font-weight: 600; line-height: 1.4; margin: 0 0 4px; }
        .hf-hint { font-size: 14px; color: ${C.barkLight}; margin: 0 0 12px; line-height: 1.4; }
        .hf-yn { display: flex; gap: 10px; }
        .hf-yn button { flex: 1; padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 700; font-family: ${FONT_BODY}; cursor: pointer; border: 2px solid ${C.sand}; background: ${C.white}; color: ${C.forest}; }
        .hf-yn button.on-yes { background: #FCEBD7; border-color: #D9822B; color: #8A4B10; }
        .hf-yn button.on-no { background: ${C.sageLight}; border-color: ${C.sage}; color: ${C.sageDark}; }
        .hf-label { display: block; font-size: 14px; font-weight: 600; margin: 12px 0 6px; }
        .hf-input { width: 100%; box-sizing: border-box; padding: 12px; font-size: 16px; font-family: ${FONT_BODY}; border: 1px solid ${C.sand}; border-radius: 10px; background: ${C.white}; color: ${C.forest}; }
        .hf-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .hf-chip { padding: 9px 12px; border-radius: 999px; border: 1.5px solid ${C.sand}; background: ${C.white}; font-size: 14px; cursor: pointer; font-family: ${FONT_BODY}; color: ${C.forest}; }
        .hf-chip.on { background: #FCEBD7; border-color: #D9822B; color: #8A4B10; font-weight: 600; }
        .hf-check { display: flex; gap: 10px; align-items: flex-start; font-size: 15px; line-height: 1.45; cursor: pointer; }
        .hf-check input { width: 22px; height: 22px; margin-top: 1px; flex-shrink: 0; accent-color: ${C.sageDark}; }
        .hf-submit { width: 100%; padding: 16px; border-radius: 999px; border: none; background: ${C.sageDark}; color: ${C.white}; font-size: 17px; font-weight: 700; font-family: ${FONT_BODY}; cursor: pointer; }
        .hf-submit:disabled { opacity: .6; }
        .hf-langs { display: flex; gap: 6px; justify-content: flex-end; }
        .hf-langs button { padding: 6px 12px; border-radius: 999px; border: 1px solid ${C.sand}; background: ${C.white}; font-size: 14px; cursor: pointer; font-family: ${FONT_BODY}; color: ${C.forest}; }
        .hf-langs button.on { background: ${C.forest}; color: ${C.white}; border-color: ${C.forest}; }
        button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid ${C.gold}; outline-offset: 2px; }
      `}</style>

      <div className="hf-wrap">
        <div className="hf-langs" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} type="button" className={l.code === lang ? 'on' : ''} onClick={() => setLang(l.code)} lang={l.code}>
              {l.label}
            </button>
          ))}
        </div>

        <p style={{ textAlign: 'center', letterSpacing: 2, fontSize: 13, color: C.gold, fontWeight: 700, margin: '18px 0 4px' }}>
          URI HERBS WORKSHOP
        </p>
        <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 30, textAlign: 'center', margin: '0 0 16px', lineHeight: 1.15 }}>
          {t.pageTitle}
        </h1>

        {done ? (
          <DoneScreen t={t} name={name.trim()} flags={flags} />
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="hf-card" style={{ fontSize: 15, lineHeight: 1.55 }}>
              {t.intro.map((p, i) => (
                <p key={i} style={{ margin: i ? '8px 0 0' : 0, fontWeight: i ? 400 : 700 }}>{p}</p>
              ))}
            </div>

            <div className="hf-card">
              <label className="hf-label" style={{ marginTop: 0 }} htmlFor="hf-date">{t.workshopDate}</label>
              <input id="hf-date" className="hf-input" type="date" value={workshopDate} onChange={(e) => setWorkshopDate(e.target.value)} />
            </div>

            <YesNoQuestion t={t} q={t.medical.q} hint={t.medical.hint} value={medical} onChange={setMedical}
              details={medicalDetails} onDetails={setMedicalDetails} />
            <YesNoQuestion t={t} q={t.blood.q} value={blood} onChange={setBlood} details={bloodDetails} onDetails={setBloodDetails} />
            <YesNoQuestion t={t} q={t.allergies.q} hint={t.allergies.hint} value={allergies} onChange={setAllergies}
              details={allergyDetails} onDetails={setAllergyDetails} />

            <div className="hf-card">
              <p className="hf-q">{t.ingredients.q}</p>
              <div className="hf-chips" style={{ margin: '10px 0 12px' }} aria-hidden="true">
                {INGREDIENTS.map((k) => (
                  <span key={k} style={{ fontSize: 13, color: C.barkLight }}>• {t.ingredientLabels[k]}</span>
                ))}
              </div>
              <YesNoButtons t={t} value={ingredientSensitivity} onChange={setIngredientSensitivity} />
              {ingredientSensitivity && (
                <>
                  <p className="hf-hint" style={{ margin: '14px 0 8px' }}>{t.ingredients.hint}</p>
                  <div className="hf-chips">
                    {INGREDIENTS.map((k) => (
                      <button key={k} type="button" className={`hf-chip${ingredients.includes(k) ? ' on' : ''}`}
                        aria-pressed={ingredients.includes(k)} onClick={() => toggleIngredient(k)}>
                        {t.ingredientLabels[k]}
                      </button>
                    ))}
                  </div>
                  <label className="hf-label" htmlFor="hf-ing-other">{t.ingredientOther}</label>
                  <input id="hf-ing-other" className="hf-input" value={ingredientDetails} maxLength={500}
                    onChange={(e) => setIngredientDetails(e.target.value)} />
                </>
              )}
            </div>

            <div className="hf-card">
              <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 22, margin: 0 }}>{t.aboutYou}</h2>
              <label className="hf-label" htmlFor="hf-name">{t.name}</label>
              <input id="hf-name" className="hf-input" autoComplete="name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
              <label className="hf-label" htmlFor="hf-email">{t.email}</label>
              <input id="hf-email" className="hf-input" type="email" autoComplete="email" inputMode="email" value={email} maxLength={200}
                onChange={(e) => setEmail(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
                <div>
                  <label className="hf-label" htmlFor="hf-age">{t.age} <span style={{ fontWeight: 400, color: C.barkLight }}>({t.optional})</span></label>
                  <input id="hf-age" className="hf-input" inputMode="numeric" value={age} maxLength={3}
                    onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} />
                </div>
                <div>
                  <label className="hf-label" htmlFor="hf-country">{t.country} <span style={{ fontWeight: 400, color: C.barkLight }}>({t.optional})</span></label>
                  <input id="hf-country" className="hf-input" autoComplete="country-name" value={country} maxLength={80}
                    onChange={(e) => setCountry(e.target.value)} />
                </div>
              </div>
              <label className="hf-label" htmlFor="hf-phone">{t.phone} <span style={{ fontWeight: 400, color: C.barkLight }}>({t.optional})</span></label>
              <input id="hf-phone" className="hf-input" type="tel" autoComplete="tel" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
              <label className="hf-label" htmlFor="hf-heard">{t.heardFrom} <span style={{ fontWeight: 400, color: C.barkLight }}>({t.optional})</span></label>
              <select id="hf-heard" className="hf-input" value={heardFrom} onChange={(e) => setHeardFrom(e.target.value as HeardFromKey | '')}>
                <option value="">—</option>
                {HEARD_FROM.map((k) => <option key={k} value={k}>{t.heardFromLabels[k]}</option>)}
              </select>
              {/* Honeypot, hidden from people */}
              <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={company} onChange={(e) => setCompany(e.target.value)}
                style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} name="company" />
            </div>

            <div className="hf-card">
              <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 22, margin: '0 0 8px' }}>{t.waiverTitle}</h2>
              <p style={{ fontSize: 14, lineHeight: 1.55, margin: '0 0 8px' }}>{t.waiverIntro}</p>
              <ul style={{ fontSize: 14, lineHeight: 1.55, paddingLeft: 20, margin: '0 0 14px' }}>
                {t.waiverPoints.map((p, i) => <li key={i} style={{ marginBottom: 6 }}>{p}</li>)}
              </ul>
              <label className="hf-check">
                <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} />
                <span style={{ fontWeight: 600 }}>{t.waiverAgree}</span>
              </label>
              <label className="hf-check" style={{ marginTop: 14, color: C.bark }}>
                <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} />
                <span>{t.newsletter}</span>
              </label>
            </div>

            {error && (
              <p role="alert" style={{ background: '#FCE4E1', color: '#8A2A1C', padding: '12px 14px', borderRadius: 10, fontSize: 15, margin: '0 0 12px' }}>
                {error}
              </p>
            )}
            <button className="hf-submit" type="submit" disabled={sending}>{sending ? t.sending : t.submit}</button>
            <p style={{ fontSize: 13, color: C.barkLight, textAlign: 'center', margin: '12px 0 0', lineHeight: 1.5 }}>{t.privacy}</p>
          </form>
        )}
      </div>
    </main>
  );
}

type T = (typeof HEALTH_FORM_TEXT)['en'];

function YesNoButtons({ t, value, onChange }: { t: T; value: YesNo; onChange: (v: boolean) => void }) {
  return (
    <div className="hf-yn">
      <button type="button" className={value === true ? 'on-yes' : ''} aria-pressed={value === true} onClick={() => onChange(true)}>{t.yes}</button>
      <button type="button" className={value === false ? 'on-no' : ''} aria-pressed={value === false} onClick={() => onChange(false)}>{t.no}</button>
    </div>
  );
}

function YesNoQuestion({
  t, q, hint, value, onChange, details, onDetails,
}: { t: T; q: string; hint?: string; value: YesNo; onChange: (v: boolean) => void; details: string; onDetails: (v: string) => void }) {
  return (
    <div className="hf-card">
      <p className="hf-q">{q}</p>
      {hint ? <p className="hf-hint">{hint}</p> : <div style={{ height: 10 }} />}
      <YesNoButtons t={t} value={value} onChange={onChange} />
      {value === true && (
        <>
          <label className="hf-label">{t.detailsLabel}</label>
          <textarea className="hf-input" rows={2} maxLength={500} placeholder={t.detailsPlaceholder} value={details}
            onChange={(e) => onDetails(e.target.value)} />
        </>
      )}
    </div>
  );
}

function DoneScreen({ t, name, flags }: { t: T; name: string; flags: string[] }) {
  const clear = flags.length === 0;
  return (
    <div className="hf-card" style={{ textAlign: 'center', borderWidth: 3, borderColor: clear ? C.sage : '#D9822B' }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 28, margin: '4px 0 6px' }}>{t.doneTitle(name)}</h2>
      <p style={{ fontSize: 17, fontWeight: 700, margin: '0 0 16px' }}>{t.doneShow}</p>
      {clear ? (
        <p style={{ background: C.sageLight, color: C.sageDark, padding: 16, borderRadius: 12, fontSize: 18, fontWeight: 700, margin: 0 }}>
          ✓ {t.doneNone}
        </p>
      ) : (
        <div style={{ background: '#FCEBD7', color: '#8A4B10', padding: 16, borderRadius: 12, textAlign: 'left' }}>
          <p style={{ fontWeight: 700, fontSize: 17, margin: '0 0 8px' }}>⚠ {t.doneFlags}</p>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 16, lineHeight: 1.5 }}>
            {flags.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </div>
      )}
      <p style={{ fontSize: 13, color: C.barkLight, margin: '16px 0 0' }}>{new Date().toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' })}</p>
    </div>
  );
}
