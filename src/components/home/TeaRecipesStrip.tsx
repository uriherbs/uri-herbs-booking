// ============================================================
// src/components/home/TeaRecipesStrip.tsx
// ============================================================
// Slim, calm strip under the home hero pointing to the free tea
// recipes lead page (/tea-recipes). Owner 2026-12-18: subtle, in the
// site's own style, not pushy — one line and one small outline button.
// ============================================================

import Link from 'next/link';
import { C, FONT_BODY } from '@/lib/theme';

export function TeaRecipesStrip() {
  return (
    <section style={{ maxWidth: 1000, margin: '0 auto', padding: '10px 20px 28px' }}>
      <div
        style={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '10px 16px',
          background: C.sageLight, border: `1px solid ${C.sand}`, borderRadius: 999, padding: '10px 18px',
          fontFamily: FONT_BODY, fontSize: 14.5, color: C.forest, textAlign: 'center',
        }}
      >
        <span>
          <span aria-hidden style={{ marginRight: 6 }}>🎁</span>
          Free gift: 13 Thai herbal tea recipes
        </span>
        <Link
          href="/tea-recipes?src=home-strip"
          style={{
            display: 'inline-flex', alignItems: 'center', height: 34, padding: '0 16px', borderRadius: 999,
            border: `1.5px solid ${C.forest}`, color: C.forest, fontWeight: 700, fontSize: 13.5, textDecoration: 'none', whiteSpace: 'nowrap',
          }}
        >
          Get them free
        </Link>
      </div>
    </section>
  );
}
