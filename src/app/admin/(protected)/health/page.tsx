// ============================================================
// src/app/admin/(protected)/health/page.tsx
// ============================================================
// Guest health & allergy forms from /health-form (owner request
// 2026-12-15). Read with the signed-in admin's session; RLS
// ("Admins read health forms", is_admin()) blocks everyone else.
// Pick a workshop date (default today, Bangkok); guests who reported
// something come first with an amber border. Forms are deleted
// automatically after 30 days (purge-health-forms cron job).
// ============================================================

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { INGREDIENT_LABELS_EN, HEARD_FROM_LABELS_EN, HEALTH_FORM_KEEP_DAYS, type IngredientKey, type HeardFromKey } from '@/lib/health-form-content';

const C = {
  sage: '#6B8F71', sageDark: '#4A7050', sageLight: '#E7EFEA', forest: '#2D4639',
  parchment: '#F5F2EC', white: '#FFFFFF', bark: '#5C4A3D', barkLight: '#8A7668', sand: '#E8E2D8',
  amber: '#D9822B', amberLight: '#FCEBD7', amberDark: '#8A4B10',
};

interface HealthFormRow {
  id: string;
  created_at: string;
  workshop_date: string;
  language: string;
  name: string;
  age: number | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  medical_condition: boolean;
  medical_details: string | null;
  blood_pressure_sugar: boolean;
  blood_details: string | null;
  allergies: boolean;
  allergy_details: string | null;
  ingredient_sensitivity: boolean;
  ingredients: string[] | null;
  ingredient_details: string | null;
  heard_from: string | null;
  newsletter_opt_in: boolean;
}

const bangkokToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });

function flagsOf(r: HealthFormRow): string[] {
  const out: string[] = [];
  if (r.medical_condition) out.push(`Medical condition${r.medical_details ? `: ${r.medical_details}` : ''}`);
  if (r.blood_pressure_sugar) out.push(`Blood pressure / sugar${r.blood_details ? `: ${r.blood_details}` : ''}`);
  if (r.allergies) out.push(`Allergy / skin sensitivity${r.allergy_details ? `: ${r.allergy_details}` : ''}`);
  if (r.ingredient_sensitivity) {
    const parts = [...(r.ingredients || []).map((k) => INGREDIENT_LABELS_EN[k as IngredientKey] || k), r.ingredient_details || ''].filter(Boolean);
    out.push(`Workshop ingredients${parts.length ? `: ${parts.join(', ')}` : ''}`);
  }
  return out;
}

export default function HealthFormsPage() {
  const [date, setDate] = useState(bangkokToday());
  const [rows, setRows] = useState<HealthFormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    (async () => {
      const { data, error } = await supabase
        .from('health_forms')
        .select('*')
        .eq('workshop_date', date)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) setError(error.message);
      else setRows((data as HealthFormRow[]) || []);
      setLoading(false);
    })();
  }, [date]);

  const withFlags = rows.map((r) => ({ r, flags: flagsOf(r) }));
  const flagged = withFlags.filter((x) => x.flags.length);
  const clear = withFlags.filter((x) => !x.flags.length);

  return (
    <div className="ua-page" style={{ maxWidth: 600, margin: '0 auto', padding: '18px 14px 60px', fontFamily: "'DM Sans'", color: C.forest, background: C.parchment, minHeight: '100vh' }}>
      <Link href="/admin" style={{ color: C.sageDark, fontSize: 14, textDecoration: 'none' }}>← Dashboard</Link>
      <h1 style={{ fontFamily: "'Crimson Pro', serif", fontSize: 30, margin: '10px 0 4px' }}>Health forms</h1>
      <p style={{ margin: '0 0 14px', color: C.barkLight, fontSize: 14 }}>
        Guest answers from the health &amp; allergy questionnaire. Private: admins only. Deleted automatically after {HEALTH_FORM_KEEP_DAYS} days.
      </p>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
        <input type="date" aria-label="Workshop date" value={date} onChange={(e) => setDate(e.target.value)}
          style={{ padding: '9px 10px', borderRadius: 10, border: `1.5px solid ${C.sand}`, fontFamily: "'DM Sans'", fontSize: 14, background: C.white, color: C.forest }} />
        {!loading && !error && (
          <span style={{ fontSize: 14 }}>
            <strong>{rows.length}</strong> forms · <strong style={{ color: flagged.length ? C.amberDark : C.sageDark }}>{flagged.length}</strong> need attention
          </span>
        )}
      </div>

      {loading && <p>Loading…</p>}
      {error && <p style={{ color: '#9A4F43' }}>Could not load forms: {error}</p>}
      {!loading && !error && rows.length === 0 && (
        <div style={{ background: C.white, borderRadius: 14, padding: 18, color: C.barkLight }}>No forms for this date yet.</div>
      )}

      <div style={{ display: 'grid', gap: 10 }}>
        {[...flagged, ...clear].map(({ r, flags }) => (
          <div key={r.id} style={{ background: C.white, borderRadius: 14, padding: '12px 14px', border: `${flags.length ? 2 : 1}px solid ${flags.length ? C.amber : C.sand}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ fontSize: 16 }}>{r.name}</strong>
              <span style={{ fontSize: 12, color: C.barkLight, whiteSpace: 'nowrap' }}>{time(r.created_at)}</span>
            </div>
            <div style={{ fontSize: 13, color: C.barkLight, marginTop: 2, wordBreak: 'break-all' }}>
              {[r.age ? `${r.age} y` : '', r.country, r.email, r.phone].filter(Boolean).join(' · ')}
            </div>
            {flags.length ? (
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: C.amberDark, fontSize: 14, lineHeight: 1.5 }}>
                {flags.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            ) : (
              <div style={{ marginTop: 8, fontSize: 14, color: C.sageDark, fontWeight: 700 }}>✓ Nothing reported</div>
            )}
            <div style={{ fontSize: 12, color: C.barkLight, marginTop: 6 }}>
              {r.heard_from ? `Heard from: ${HEARD_FROM_LABELS_EN[r.heard_from as HeardFromKey] || r.heard_from}` : ''}
              {r.newsletter_opt_in ? `${r.heard_from ? ' · ' : ''}newsletter: yes` : ''}
              {r.language !== 'en' ? ` · form in ${r.language}` : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
