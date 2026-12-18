// ============================================================
// src/app/workshops/[slug]/page.tsx
// ============================================================
// Single workshop content page — hero, intro, alternating content
// blocks, "you'll take home" callout, gallery, price + booking CTA.
//
// This is a visual/layout upgrade only. All data wiring is
// unchanged: still getWorkshopPageData(slug) from
// workshop-content-service.ts (real hero/intro/content_blocks/
// gallery/price from Supabase), still notFound() on a bad slug.
// Previously written with React.createElement (an `E` helper) —
// rewritten here as plain JSX, matching every other page in the
// project; behavior is identical, only the authoring style changed.
//
// Layout/typography ported from the closest analog in the
// uri-herbs-v0-design mockup: it has no dedicated workshop page, but
// its blog post page (app/blog/[slug]/page.tsx +
// components/blog/post-content.tsx) is the same shape — a single
// centered column with a "back" link, an eyebrow label + serif
// title, a LeafFrame-wrapped hero image, and flowing body content —
// so that page's visual language is what's reused here.
// ============================================================

import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getWorkshopPageData } from '@/lib/workshop-content-service';
import { getPlaceholderWorkshopImage } from '@/lib/workshop-placeholder-images';
import { parseVideoUrl, youTubeEmbedUrl } from '@/lib/video-url';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { LeafFrame } from '@/components/LeafFrame';
import { PillButton } from '@/components/PillButton';
import { C, FONT_DISPLAY, FONT_BODY, FONT_IMPORT } from '@/lib/theme';
import PromoBanner from '@/components/PromoBanner';
import { promoFor, promoPrice } from '@/lib/promotions';
import { workshopSeo } from '@/lib/workshop-seo';
import { ReviewsSection } from '@/components/home/ReviewsSection';

const ArrowLeftSVG = () => (
  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const w = await getWorkshopPageData(params.slug);
  if (!w) return {};
  // The root layout's title template adds " · Uri Herbs Workshop", so the
  // brand isn't repeated here. "Workshop in Chiang Mai" is what people
  // actually search for.
  const name = /workshop|class|mastery/i.test(w.name) ? w.name : `${w.name} Workshop`;
  const seo = workshopSeo(w.slug);
  return {
    title: seo ? { absolute: seo.title } : `${name} in Chiang Mai`,
    description: seo?.description || w.intro_paragraph || w.description || undefined,
    alternates: { canonical: `/workshops/${w.slug}` },
  };
}

export default async function WorkshopPage({ params }: { params: { slug: string } }) {
  const w = await getWorkshopPageData(params.slug);
  if (!w) notFound();

  const heroImage = w.hero_image_url || getPlaceholderWorkshopImage(w.slug, 0);
  // Top of the detail page: the workshop video if one is set (admin →
  // Content → "Detail page video"), otherwise the photo as before.
  const heroVideo = parseVideoUrl(w.hero_video_url);
  // Website promotion on this workshop's single package (lib/promotions).
  const promo = promoFor(w.package_slug);
  // Facts row, FAQs, related workshops and structured data (lib/workshop-seo).
  const seo = workshopSeo(w.slug);
  const jsonLd = seo
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: seo.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.uriherbs.com/' },
            { '@type': 'ListItem', position: 2, name: w.name, item: `https://www.uriherbs.com/workshops/${w.slug}` },
          ],
        },
      ]
    : null;

  return (
    <div style={{ background: C.parchment, minHeight: '100vh' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            ${FONT_IMPORT}
            * { box-sizing: border-box; }
            .wblock { display: grid; gap: 24px; margin-bottom: 40px; align-items: center; }
            @media (min-width: 700px) {
              .wblock { grid-template-columns: 1fr 1fr; gap: 40px; }
              .wblock.rev .wblock-img { order: 2; }
            }
            .gallery-item { border-radius: 14px; overflow: hidden; aspect-ratio: 1; }
            .wfacts { margin: 20px 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
            .wfacts > div { background: ${C.white}; border: 1px solid ${C.sand}; border-radius: 14px; padding: 10px 14px; }
            .wfacts dt { font-family: ${FONT_BODY}; font-size: 11.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: ${C.sageDark}; }
            .wfacts dd { margin: 3px 0 0; font-family: ${FONT_BODY}; font-size: 14.5px; color: ${C.forest}; }
            .wfaq { background: ${C.white}; border: 1px solid ${C.sand}; border-radius: 14px; padding: 14px 18px; margin-bottom: 10px; }
            .wfaq summary { cursor: pointer; font-family: ${FONT_BODY}; font-weight: 700; font-size: 15.5px; color: ${C.forest}; }
            .wfaq p { margin: 10px 0 0; font-family: ${FONT_BODY}; font-size: 15px; line-height: 1.7; color: ${C.bark}; }
            .wrel { display: grid; gap: 4px; background: ${C.sageLight}; border-radius: 14px; padding: 14px 16px; text-decoration: none; font-family: ${FONT_BODY}; color: ${C.forest}; }
            .wrel span { font-size: 14px; color: ${C.bark}; }
          `,
        }}
      />

      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      <SiteHeader />
      {promo && <PromoBanner slug={w.package_slug ?? undefined} />}

      <main style={{ maxWidth: 880, margin: '0 auto', padding: '40px 20px 80px' }}>
        <Link
          href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: FONT_BODY,
            fontSize: 14,
            fontWeight: 600,
            color: C.barkLight,
            textDecoration: 'none',
          }}
        >
          <ArrowLeftSVG /> Back to Workshops
        </Link>

        <div style={{ marginTop: 24 }}>
          <p style={{ margin: 0, fontFamily: FONT_BODY, fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.gold }}>
            Our Workshops
          </p>
          <h1 style={{ margin: '8px 0 0', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 'clamp(30px,5vw,44px)', color: C.forest, lineHeight: 1.1 }}>
            {w.name}
          </h1>
          {w.duration_minutes && (
            <p style={{ margin: '10px 0 0', fontFamily: FONT_BODY, fontSize: 14, color: C.barkLight }}>
              {w.duration_minutes}-minute workshop
            </p>
          )}
        </div>

        {seo && (
          <dl className="wfacts">
            {seo.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div style={{ marginTop: 32, display: 'flex', justifyContent: 'center' }}>
          {/* Real hero_image_url from the DB when this workshop has
              one; an AI-generated placeholder (see
              src/lib/workshop-placeholder-images.ts) only if it's
              null. No code change needed here once every workshop has
              a real photo — the placeholder just stops being used. */}
          <LeafFrame>
            {heroVideo?.kind === 'youtube' ? (
              <iframe
                src={youTubeEmbedUrl(heroVideo.id)}
                title={`${w.name} video`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                style={{
                  display: 'block', border: 0, maxWidth: '82vw',
                  ...(heroVideo.vertical
                    ? { width: 360, aspectRatio: '9 / 16' }
                    : { width: 640, aspectRatio: '16 / 9' }),
                }}
              />
            ) : heroVideo?.kind === 'file' ? (
              <video
                src={heroVideo.url}
                poster={w.hero_image_url || undefined}
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                // width:auto + max sizes keeps the video's own shape (landscape or
                // vertical phone video) instead of adding black bars.
                style={{ display: 'block', width: 'auto', height: 'auto', maxWidth: 'min(640px, 82vw)', maxHeight: '75vh' }}
              />
            ) : (
              <img
                src={heroImage}
                alt={w.name}
                style={{ display: 'block', width: 640, maxWidth: '82vw', aspectRatio: '16 / 10', objectFit: 'cover' }}
              />
            )}
          </LeafFrame>
        </div>

        {w.intro_paragraph && (
          <p
            style={{
              margin: '40px auto 0',
              maxWidth: 640,
              fontFamily: FONT_DISPLAY,
              fontStyle: 'italic',
              fontWeight: 500,
              fontSize: 'clamp(19px,2.4vw,23px)',
              lineHeight: 1.6,
              color: C.forest,
              textAlign: 'center',
            }}
          >
            {w.intro_paragraph}
          </p>
        )}

        {w.slug === 'tea-blending' && (
          <p style={{ margin: '18px auto 0', textAlign: 'center', fontFamily: FONT_BODY, fontSize: 14.5, color: C.barkLight }}>
            Want a taste first?{' '}
            <Link href="/tea-recipes?src=tea-workshop-page" style={{ color: C.sageDark, fontWeight: 700 }}>Get 13 of our recipes free.</Link>
          </p>
        )}

        {w.content_blocks.length > 0 && (
          <div style={{ marginTop: 56 }}>
            {w.content_blocks.map((b, i) => (
              <div key={b.id} className={`wblock ${i % 2 ? 'rev' : ''}`}>
                {b.image_url && (
                  <div className="wblock-img" style={{ borderRadius: 20, overflow: 'hidden', aspectRatio: '4 / 3' }}>
                    <img src={b.image_url} alt={b.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                )}
                <div>
                  <div style={{ width: 32, height: 3, background: C.gold, marginBottom: 14 }} />
                  <h2 style={{ margin: '0 0 12px', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 24, color: C.forest }}>
                    {b.title}
                  </h2>
                  <p style={{ margin: 0, fontFamily: FONT_BODY, fontSize: 15, lineHeight: 1.75, color: C.bark }}>
                    {b.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {w.takeaway_description && (
          <div
            style={{
              background: C.sageLight,
              borderRadius: 18,
              padding: '24px 26px',
              borderLeft: `4px solid ${C.sage}`,
            }}
          >
            <p style={{ margin: '0 0 6px', fontFamily: FONT_BODY, fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.sageDark }}>
              You&rsquo;ll take home
            </p>
            <p style={{ margin: 0, fontFamily: FONT_BODY, fontSize: 15, lineHeight: 1.6, color: C.forest }}>
              {w.takeaway_description}
            </p>
          </div>
        )}

        {w.gallery.length > 0 && (
          <div style={{ marginTop: 44 }}>
            <h2 style={{ margin: '0 0 18px', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 22, color: C.forest }}>
              Gallery
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
              {w.gallery.map((g) => (
                <div key={g.id} className="gallery-item">
                  {g.media_type === 'video' ? (
                    <video src={g.media_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted loop playsInline />
                  ) : (
                    <img src={g.media_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {seo && (
          <section style={{ marginTop: 48 }} aria-labelledby="faq-h">
            <h2 id="faq-h" style={{ margin: '0 0 14px', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 26, color: C.forest }}>
              Questions guests ask
            </h2>
            {seo.faqs.map((f) => (
              <details key={f.q} className="wfaq">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </section>
        )}
        {seo && seo.related.length > 0 && (
          <section style={{ marginTop: 40 }}>
            <h2 style={{ margin: '0 0 14px', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 22, color: C.forest }}>
              Make it a combo
            </h2>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              {seo.related.map((r) => (
                <Link key={r.slug} href={`/workshops/${r.slug}`} className="wrel">
                  <strong>{r.name}</strong>
                  <span>{r.why}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <div
          style={{
            marginTop: 48,
            paddingTop: 28,
            borderTop: `1px solid ${C.sand}`,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          {w.price_thb != null && promo ? (
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 30, color: C.forest }}>
              <span style={{ textDecoration: 'line-through', color: C.barkLight, fontSize: 22, fontWeight: 400, marginRight: 10 }}>
                ฿{w.price_thb.toLocaleString()}
              </span>
              ฿{promoPrice(w.price_thb, promo).toLocaleString()}
              <span style={{ marginLeft: 8, fontFamily: FONT_BODY, fontWeight: 400, fontSize: 14, color: C.barkLight }}>
                per person{w.duration_minutes ? `, ${w.duration_minutes} min` : ''}
              </span>
              <div style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 14, color: C.gold, marginTop: 4 }}>
                {promo.percent}% off · {promo.detail} · no code needed
              </div>
            </div>
          ) : w.price_thb != null ? (
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 30, color: C.forest }}>
              ฿{w.price_thb.toLocaleString()}
              <span style={{ marginLeft: 8, fontFamily: FONT_BODY, fontWeight: 400, fontSize: 14, color: C.barkLight }}>
                per person{w.duration_minutes ? `, ${w.duration_minutes} min` : ''}
              </span>
            </div>
          ) : (
            <div />
          )}
          <PillButton href="/book" size="lg">
            Book This Workshop
          </PillButton>
        </div>
      </main>
      {seo && <ReviewsSection compact />}
      <SiteFooter />
    </div>
  );
}
