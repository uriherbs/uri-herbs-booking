// ============================================================
// Shop address / hours / map link: one source for the homepage
// "Visit us" strip and the LocalBusiness schema (PR #55 / #56), so
// they can't drift apart. Keep identical to the Google Business Profile.
// ============================================================

export const SHOP_STREET = '44/3 Si Phum Soi 9';
export const SHOP_ADDRESS_LINE = `${SHOP_STREET}, Tambon Si Phum, Chiang Mai Old City 50200`;

// Open every day, Sunday included (owner, 2 Dec 2026).
export const SHOP_OPENS = '09:00';
export const SHOP_CLOSES = '17:00';
export const WORKSHOPS_FROM = '10:00';

// Google Maps place "Uri Herbs Workshop" (same Place ID as /contact).
export const SHOP_PLACE_ID = 'ChIJxecF1bQ72jAREMxTp8PDykE';
export const SHOP_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=Uri%20Herbs%20Workshop&query_place_id=${SHOP_PLACE_ID}`;
