// ============================================================
// POST /api/health-form
// ============================================================
// Saves one guest's health & allergy questionnaire (/health-form)
// into `health_forms` with the service role. The table has no public
// insert policy and only admins can read it (RLS is_admin()); rows
// are deleted after 30 days by the purge-health-forms cron job.
//
// The newsletter box is separate and unticked by default. Only if the
// guest ticks it do we copy name + email (nothing about health) into
// `leads` with consent, so marketing never touches health answers.
//
// Rate limit: a whole group may share the workshop Wi-Fi (one IP),
// so 40 per 15 minutes.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { EMAIL_RE } from '@/lib/email-typos';
import { HEALTH_FORM_TEXT, INGREDIENTS, HEARD_FROM, LANGS, type Lang } from '@/lib/health-form-content';

export const runtime = 'nodejs';

const clean = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

function bangkokToday() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

export async function POST(request: NextRequest) {
  const rate = await checkRateLimit('health-form', getClientIp(request), { maxHits: 40, windowSeconds: 15 * 60 });
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many forms from this connection. Please show this screen to your instructor.' }, { status: 429 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  // Honeypot: real guests never see or fill this field.
  if (clean(body.company)) return NextResponse.json({ success: true });

  const lang: Lang = LANGS.some((l) => l.code === body.language) ? body.language : 'en';
  const t = HEALTH_FORM_TEXT[lang];

  const name = clean(body.name, 120);
  const email = clean(body.email, 200).toLowerCase();
  if (!name) return NextResponse.json({ error: t.errName }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: t.errEmail }, { status: 400 });

  const { medical, blood, allergies, ingredientSensitivity } = body;
  if (![medical, blood, allergies, ingredientSensitivity].every(isBool)) {
    return NextResponse.json({ error: t.errAnswerAll }, { status: 400 });
  }
  if (body.waiver !== true) return NextResponse.json({ error: t.errWaiver }, { status: 400 });

  const ingredients: string[] = ingredientSensitivity && Array.isArray(body.ingredients)
    ? body.ingredients.filter((k: unknown) => typeof k === 'string' && (INGREDIENTS as readonly string[]).includes(k))
    : [];

  const date = /^\d{4}-\d{2}-\d{2}$/.test(clean(body.workshopDate, 10)) ? clean(body.workshopDate, 10) : bangkokToday();
  const ageNum = parseInt(clean(body.age, 3), 10);
  const heard = (HEARD_FROM as readonly string[]).includes(body.heardFrom) ? body.heardFrom : null;
  const newsletter = body.newsletter === true;

  const db = getServiceClient();
  const { error } = await db.from('health_forms').insert({
    workshop_date: date,
    language: lang,
    name,
    age: Number.isFinite(ageNum) && ageNum > 0 && ageNum < 120 ? ageNum : null,
    country: clean(body.country, 80) || null,
    phone: clean(body.phone, 40) || null,
    email,
    medical_condition: medical,
    medical_details: medical ? clean(body.medicalDetails, 500) || null : null,
    blood_pressure_sugar: blood,
    blood_details: blood ? clean(body.bloodDetails, 500) || null : null,
    allergies,
    allergy_details: allergies ? clean(body.allergyDetails, 500) || null : null,
    ingredient_sensitivity: ingredientSensitivity,
    ingredients,
    ingredient_details: ingredientSensitivity ? clean(body.ingredientDetails, 500) || null : null,
    heard_from: heard,
    waiver_accepted: true,
    waiver_text: [HEALTH_FORM_TEXT.en.waiverIntro, ...HEALTH_FORM_TEXT.en.waiverPoints].join('\n'),
    newsletter_opt_in: newsletter,
  });
  if (error) {
    console.error('health-form insert failed:', error.message);
    return NextResponse.json({ error: t.errServer }, { status: 500 });
  }

  if (newsletter) {
    const { error: leadErr } = await db.from('leads').upsert(
      {
        landing: 'health-form',
        name,
        email,
        country: clean(body.country, 80) || null,
        source: 'health-form',
        consent_marketing: true,
        consent_text: HEALTH_FORM_TEXT.en.newsletter,
        tags: ['workshop-guest', 'src:health-form'],
      },
      { onConflict: 'email,landing' }
    );
    if (leadErr) console.error('health-form newsletter lead failed:', leadErr.message);
  }

  return NextResponse.json({ success: true });
}
