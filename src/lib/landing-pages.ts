// ============================================================
// src/lib/landing-pages.ts
// ============================================================
// Lead-collection landing pages (owner request 2026-11-04). One page
// per workshop, all built from the same template
// (components/landing/LeadLandingPage.tsx). To add a page:
//   1. add a config object below and register it in LANDING_PAGES
//   2. create src/app/<slug>/page.tsx that renders it (copy tea-recipes)
//   3. put the gift PDF in public/downloads/
//   4. create the coupon code in Admin → Coupons
//
// The tea page is first (event 9–11 Nov 2026, 80–100 guests). Its
// recipes are the 13 from the workshop recipe book (owner-approved
// 2026-11-07): traditional-use wording only, no medical claims.
// ============================================================

export interface Recipe {
  name: string;
  tagline: string;              // the "benefit" line from the recipe card menu page
  videoFresh?: string;          // YouTube Short id: fresh-herb version (button shows only when set)
  videoTeaBag?: string;         // YouTube Short id: dried tea-bag version (button shows only when set)
}

/**
 * Recipes page (/tea-recipes/full), linked from the gift email.
 * All videos are VERTICAL (9:16, YouTube Shorts — owner 2026-11-07).
 * When a video is up, paste its id here — the id is the part after
 * /shorts/ (youtube.com/shorts/AbC123xyz → 'AbC123xyz') or after watch?v=.
 *   - overviewYoutubeId: the general "how we make Thai herbal tea" video
 *     (until set, the page shows "video coming soon")
 *   - playlistUrl: link to the full playlist (button hidden until set)
 *   - per recipe: add videoFresh and/or videoTeaBag to that recipe in TEA_RECIPES.recipes
 *     (id = the part after /shorts/ in the YouTube link)
 */
export const RECIPE_VIDEOS: { overviewYoutubeId: string | null; playlistUrl: string | null } = {
  overviewYoutubeId: 'sU0rUo1jhMQ', // owner's welcome video, 2026-11-27
  playlistUrl: 'https://www.youtube.com/playlist?list=PLIBv1dcPXAvg', // "Tea Recipes Reel Video" (unlisted)
};
export const RECIPES_PAGE_PATH = '/tea-recipes/full';

/**
 * What a guest gets, chosen by the ?src= of the link/QR they came from
 * (owner decisions 2026-11-07): a PERSONAL code per guest — one use,
 * valid 90 days, 10% — minted by /api/leads. Matching is by prefix, in
 * order; the last offer with sourcePrefixes [] is the default.
 * Plain data only (this config is passed to a client component).
 */
export interface LeadOffer {
  key: string;
  sourcePrefixes: string[];     // e.g. ['event'] matches event-nov26
  tag: string;                  // saved on the lead, used in Admin → Leads and the monthly report
  couponPrefix: string;         // personal code looks like TEA-7K2F
  percent: number;
  packageSlugs: string[] | null; // null = every workshop
  validDays: number;
  giftLine: string;             // shown on the page and in the email
  forFriend?: boolean;          // "share this code with a friend"
}

export interface LandingPageConfig {
  slug: string;                 // URL path and leads.landing value
  workshopName: string;         // shown in the email
  workshopUrl: string;          // "learn more" link
  bookUrl: string;              // booking link (coupon is applied on the Payment step)
  heroImage: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  giftTitle: string;            // what the guest gets
  giftPoints: string[];
  offers: LeadOffer[];
  pdfUrl: string;               // public/downloads/...
  recipes: Recipe[];
  recipesPageUrl: string;       // the page the email links to (PDF + videos)
  defaultSource: string;        // stored when the URL has no ?src=
  welcomeVideoId: string | null; // 9:16 YouTube Short under the hero (id after /shorts/); null = "coming soon" spot
  tiles: string[];              // small tiles under the video
  footerLine: string;
}

// Our RedNote (Xiaohongshu) account — shown to Chinese guests (?src=shop-cn).
// Owner 2026-11-07: guest posts a note about the workshop and tags us, then
// shows it to staff for a small gift. Framed as "share", never "review".
export const REDNOTE = { name: 'URI Herbs｜悠理草本', id: '49979919163' };

// Every package that includes the tea workshop.
const TEA_PACKAGES = ['single-tea', 'combo-tea-inhaler', 'combo-tea-ball', 'journey-full'];

export const TEA_RECIPES: LandingPageConfig = {
  slug: 'tea-recipes',
  workshopName: 'Herbal Tea Blending',
  workshopUrl: '/workshops/tea-blending',
  bookUrl: '/book',
  heroImage: '/tea-recipes/hero.webp', // owner's photo 2026-12-18; hero.jpg is the share-preview copy
  eyebrow: 'Free recipe book · Uri Herbs Workshop, Chiang Mai',
  title: '13 Thai Herbal Teas from Our Chiang Mai Workshop',
  subtitle: 'Free recipes, the same ones we brew with our guests.',
  giftTitle: 'What you get',
  giftPoints: [
    '13 Thai herbal tea recipes from our workshop (printable PDF)',
    'Fresh-herb and tea-bag versions of every blend',
    'A personal 10% code for our workshops (sent with the recipes)',
  ],
  offers: [
    {
      // Shop customers after a workshop — they already came, so the code is for a friend.
      key: 'shop', sourcePrefixes: ['shop'], tag: 'shop-customer', couponPrefix: 'FRIEND',
      percent: 10, packageSlugs: null, validDays: 90, forFriend: true,
      giftLine: 'A personal code for a friend: 10% off any workshop',
    },
    {
      key: 'event', sourcePrefixes: ['event'], tag: 'event', couponPrefix: 'TEA',
      percent: 10, packageSlugs: TEA_PACKAGES, validDays: 90,
      giftLine: 'Your personal code: 10% off a tea blending workshop',
    },
    {
      key: 'social', sourcePrefixes: ['instagram', 'facebook', 'fb', 'tiktok', 'rednote', 'ads'], tag: 'social', couponPrefix: 'TEA',
      percent: 10, packageSlugs: TEA_PACKAGES, validDays: 90,
      giftLine: 'Your personal code: 10% off a tea blending workshop',
    },
    {
      key: 'default', sourcePrefixes: [], tag: 'website', couponPrefix: 'TEA',
      percent: 10, packageSlugs: TEA_PACKAGES, validDays: 90,
      giftLine: 'Your personal code: 10% off a tea blending workshop',
    },
  ],
  pdfUrl: '/downloads/uri-herbs-tea-recipes.pdf',
  defaultSource: 'tea-recipes-page',
  // The 13 workshop recipes (owner-approved PDF, 2026-11-07). Taglines =
  // the "Main benefits" column of the PDF menu page; keep them in sync.
  recipes: [
    { name: "Moon Cycle Soothe", tagline: "Traditional warming brew for women's monthly comfort", videoFresh: "VQddM8reutU", videoTeaBag: "HgbN9xyS4kg" },
    { name: "The End of Numb", tagline: "Thai \"wind\" herbs to warm cold hands and feet", videoFresh: "603Y1FRLjzQ", videoTeaBag: "btE_p-SI1yE" },
    { name: "Thai Shield Elixir", tagline: "Daily Thai tonic to keep the body warm and strong", videoFresh: "t0bIC11tetI", videoTeaBag: "eZl3SiIOGOc" },
    { name: "Siam Sunset Sip", tagline: "Warm spices to settle the belly after a meal", videoFresh: "WjJMu5r6rPw", videoTeaBag: "ar1li3TDBXo" },
    { name: "Happy Gut Harmony", tagline: "After-meal brew for a light, easy belly", videoFresh: "dgMoKgWTyTU", videoTeaBag: "igaAF1btvJg" },
    { name: "Zen Weight Wellness", tagline: "Black ginger for energy, a light cup after meals", videoFresh: "SU7WlOApyF8", videoTeaBag: "EYjYlC6w87E" },
    { name: "Siam Sugar Stopper", tagline: "Tart Thai fruits to cool and refresh the body", videoFresh: "qkzFH-4aKHs", videoTeaBag: "kGMWeAhueuY" },
    { name: "Siam Slim Sip", tagline: "The Thai leaf that tames a sweet tooth", videoFresh: "f5XoMHAgggE", videoTeaBag: "OmloJjydbVs" },
    { name: "Chiang Mai Clarity", tagline: "Thai blue flower tea for a fresh, clear mind", videoFresh: "7M6ZlCk1Ivc", videoTeaBag: "30ZW28znO-w" },
    { name: "Zen Head", tagline: "Cooling Thai herbs to ease a busy, heavy head", videoFresh: "L3-j00UgrUM", videoTeaBag: "A5YZK2HII7k" },
    { name: "Golden Peace", tagline: "Golden roots and lemongrass to ground body and mind", videoFresh: "9-P_Kthnc7w", videoTeaBag: "06yljZ2DU30" },
    { name: "Kraphao Holy Harmony", tagline: "Holy basil to calm the mind and settle the stomach", videoFresh: "O4XCNET-LeE", videoTeaBag: "UTOOXdaHh3I" },
    { name: "Siam Floral Whisper", tagline: "Thai flowers to cool the body and soothe the heart", videoFresh: "mZiGHsV1jPs", videoTeaBag: "Q5ckwAVv9yM" },
  ],
  recipesPageUrl: RECIPES_PAGE_PATH,
  welcomeVideoId: 'sU0rUo1jhMQ', // Mali's welcome video (vertical 9:16), owner 2026-12-18
  tiles: ['13 recipes', 'Fresh & dried versions', 'How-to videos'],
  footerLine: 'Nature provides. You create.',
};

export const LANDING_PAGES: Record<string, LandingPageConfig> = {
  [TEA_RECIPES.slug]: TEA_RECIPES,
};

/** The offer for a given ?src= value (shop-cn → shop, event-nov26 → event…). */
export function pickOffer(page: LandingPageConfig, src: string): LeadOffer {
  const s = src.toLowerCase();
  return (
    page.offers.find((o) => o.sourcePrefixes.some((p) => s === p || s.startsWith(`${p}-`) || s.startsWith(p))) ||
    page.offers.find((o) => o.sourcePrefixes.length === 0) ||
    page.offers[page.offers.length - 1]
  );
}
