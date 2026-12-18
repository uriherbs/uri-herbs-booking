// ============================================================
// src/app/health-form/page.tsx
// ============================================================
// Guest health & allergy questionnaire (owner request 2026-12-15).
// Replaces the systeme.io quiz at uherbhouse.systeme.io/health.
// Guests scan the QR at the workshop, answer, and show the thank-you
// screen to the instructor. Answers go to Supabase `health_forms`
// (admins only) and are deleted after 30 days.
//
// The printed QR points at uriherbs.com/health, which next.config.js
// still redirects to systeme.io. Switching that redirect to this page
// is a separate step the owner approves.
// Not in the sitemap and noindex.
// ============================================================

import type { Metadata } from 'next';
import HealthForm from './HealthForm';

export const metadata: Metadata = {
  title: 'Health & Allergy Questionnaire | Uri Herbs Workshop',
  description: 'A short health and allergy questionnaire for Uri Herbs Workshop guests.',
  robots: { index: false, follow: false },
};

export default function HealthFormPage() {
  return <HealthForm />;
}
