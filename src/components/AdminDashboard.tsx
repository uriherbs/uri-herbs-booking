'use client';

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  useAdminDayData,
  useAdminMonthSummary,
  adminUpdateBookingStatus,
  adminToggleSlotBlock,
} from "@/lib/hooks";
import { cancelBookingAsAdmin } from "@/lib/booking-service";
import { C } from "@/lib/admin-theme";
import { HERBAL_BLOCKS, getAromaBlocksForDate } from "@/lib/admin-schedule";
import ManualBookingModal from "@/components/admin/ManualBookingModal";

// Presentation-only icon lookup, matching the customer booking flow
const ICON_MAP = {
  "single-tea": "🍵",
  "single-inhaler": "🌿",
  "single-massage-ball": "🌾",
  "combo-tea-inhaler": "🍵🌿",
  "combo-inhaler-ball": "🌿🌾",
  "combo-tea-ball": "🍵🌾",
  "journey-full": "✦",
  "skincare-aromatherapy": "❋",
};

// Given a booking row (with start_time + package duration), compute
// which hourly grid blocks it occupies — same math as the booking
// engine's get_required_blocks(), done client-side for display grouping.
function computeBlocks(startTime, durationMinutes) {
  const grid = ["10:00", "11:00", "12:00", "14:00", "15:00", "16:00"];
  const idx = grid.indexOf(startTime.slice(0, 5));
  const n = Math.round(durationMinutes / 60);
  if (idx === -1) return [startTime.slice(0, 5)];
  return grid.slice(idx, idx + n);
}

// Maps a raw DB booking row (+ its joined package) into the shape
// the presentational components below expect.
function mapBooking(row) {
  const pkg = row.packages;
  return {
    id: row.id,
    ref: row.booking_ref,
    package: pkg?.name || "Workshop",
    pkgSlug: pkg?.slug,
    icon: ICON_MAP[pkg?.slug] || "🌿",
    duration: pkg?.duration_minutes || 60,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    blocks: computeBlocks(row.start_time, pkg?.duration_minutes || 60),
    guests: row.num_participants,
    group: row.instructor_group, // legacy table letter on old bookings; not used for capacity since 2026-09-30
    isPrivate: !!row.is_private,
    name: row.customer_name,
    email: row.customer_email || "",
    phone: row.customer_phone || "",
    notes: row.customer_notes || "",
    hasMinors: row.has_minors,
    price: row.total_price_thb,
    // Travel-site booking: price is the platform's net payout. Net unknown
    // (or an older booking that only has our list price) shows "unknown".
    isOta: row.booking_source === "ota",
    netUnknown: row.booking_source === "ota" && (!!row.net_unknown || row.retail_price_thb == null),
    retail: row.retail_price_thb ?? null,
    couponCode: row.coupon_code || null,
    discount: row.discount_thb || 0,
    attendance: row.attendance_status,
    payment: row.payment_status,
    calendar: pkg?.calendar_type || "herbal",
  };
}

// ══════════════════════════════════════════════════════════════════
// SVG ICONS
// ══════════════════════════════════════════════════════════════════

const Icons = {
  leaf: (sz = 16, col = C.sage) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill={col} opacity="0.85">
      <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22.5C7.76 17.66 9.41 12.67 18 11.18V14C21.78 10.58 20 2 20 2S13.21 4.58 17 8Z"/>
    </svg>
  ),
  check: (sz = 16, col = "#fff") => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="3" strokeLinecap="round"><path d="M5 12l5 5L19 7"/></svg>
  ),
  x: (sz = 14, col = C.coral) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
  ),
  chevDown: (col = C.forest) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
  ),
  chevUp: (col = C.forest) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2"><path d="M18 15l-6-6-6 6"/></svg>
  ),
  chevLeft: (col = C.forest) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
  ),
  chevRight: (col = C.forest) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2"><path d="M9 6l6 6-6 6"/></svg>
  ),
  user: (sz = 14, col = C.barkLight) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round">
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
    </svg>
  ),
  phone: (sz = 13, col = C.barkLight) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2">
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.79 19.79 0 012.12 4.18 2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
    </svg>
  ),
  mail: (sz = 13, col = C.barkLight) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2">
      <rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-8.97 5.7a1.94 1.94 0 01-2.06 0L2 7"/>
    </svg>
  ),
  ban: (sz = 14, col = C.coral) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M4.93 4.93l14.14 14.14"/></svg>
  ),
  lock: (sz = 14, col = C.barkLight) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2">
      <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
    </svg>
  ),
  unlock: (sz = 14, col = C.sage) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2">
      <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 019.9-1"/>
    </svg>
  ),
  alert: (sz = 14, col = C.gold) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/>
    </svg>
  ),
calendar: (sz = 16, col = C.forest) => (<svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>),
  edit: (sz = 15, col = "#fff") => (<svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>),
  };

// ══════════════════════════════════════════════════════════════════
// HELPER COMPONENTS
// ══════════════════════════════════════════════════════════════════

function formatTime12(t) {
  const h = parseInt(t.split(":")[0]);
  return `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`;
}

// Seat gauge (owner decision 2026-09-30: count people, not tables).
// Herbal hour = two areas (a table of up to 8 + instructor each).
// Groups share 12 seats. A private session takes a whole area (1–8
// people) or both (9–16); with one area private, the other takes up to
// 8 group people or one more private. Aromatherapy: 4 chairs, private
// closes the session. Group seats left — mirrors seats_left() in the DB.
function privateAreas(bookings) {
  return bookings.reduce((s, b) => s + (b.isPrivate ? (b.guests <= 8 ? 1 : 2) : 0), 0);
}
function seatsLeft(calendar, group, priv, areas) {
  if (calendar === "aromatherapy") return priv > 0 ? 0 : Math.max(0, 4 - group);
  if (areas >= 2) return 0;
  return Math.max(0, (areas === 1 ? 8 : 12) - group);
}

function CapacityGauge({ group, priv, areas = 0, calendar = "herbal", blocked }) {
  if (blocked) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{
          flex: 1, height: 8, borderRadius: 4, overflow: "hidden",
          background: `repeating-linear-gradient(135deg, ${C.sand}, ${C.sand} 3px, ${C.mist} 3px, ${C.mist} 6px)`,
        }}/>
        <span style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight, fontWeight: 600 }}>BLOCKED</span>
      </div>
    );
  }
  const isAroma = calendar === "aromatherapy";
  const groupMax = isAroma ? 4 : areas >= 2 ? 0 : areas === 1 ? 8 : 12;
  const spaceMax = isAroma ? 4 : 16;
  const left = seatsLeft(calendar, group, priv, areas);
  const pctG = Math.min(100, (group / spaceMax) * 100);
  const pctP = Math.min(100 - pctG, (priv / spaceMax) * 100);
  return (
    <div>
      <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", background: C.mist }}>
        {pctG > 0 && <div style={{ width: `${pctG}%`, background: C.sage, transition: "width 0.3s" }}/>}
        {pctP > 0 && <div style={{ width: `${pctP}%`, background: C.coral, transition: "width 0.3s" }}/>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, gap: 8 }}>
        <div style={{ display: "flex", gap: 10, fontSize: 11, fontFamily: "'DM Sans'", color: C.barkLight }}>
          <span><span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: C.sage, marginRight: 3, verticalAlign: "middle" }}/>Group {group}/{groupMax}</span>
          {priv > 0 && <span><span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: C.coral, marginRight: 3, verticalAlign: "middle" }}/>Private {priv}</span>}
        </div>
        <span style={{
          fontSize: 11, fontFamily: "'DM Sans'", fontWeight: 600, whiteSpace: "nowrap",
          color: left === 0 ? C.coral : left <= 3 ? C.gold : C.sage,
        }}>{left === 0 ? "Full" : `${left} left`}</span>
      </div>
    </div>
  );
}

function StatusBadge({ status, type }) {
  const configs = {
    attendance: {
      arrived: { bg: C.sageLight, color: C.sageDark, border: C.sage, label: "Arrived" },
      pending: { bg: C.goldPale, color: C.gold, border: "#D4BC8E", label: "Pending" },
      no_show: { bg: C.coralPale, color: C.coral, border: C.coral, label: "No-show" },
    },
    payment: {
      paid: { bg: C.sageLight, color: C.sageDark, border: C.sage, label: "Paid" },
      unpaid: { bg: C.coralPale, color: C.coral, border: "#E0A89E", label: "Unpaid" },
    },
  };
  const cfg = configs[type]?.[status];
  if (!cfg) return null;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "3px 10px", borderRadius: 20,
      background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`,
      fontFamily: "'DM Sans'", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap",
    }}>{cfg.label}</span>
  );
}

// ══════════════════════════════════════════════════════════════════
// BOOKING ROW — individual participant with action toggles
// ══════════════════════════════════════════════════════════════════

function BookingRow({ booking, onUpdate, onCancel }) {
  const [expanded, setExpanded] = useState(false);

  const cycleAttendance = () => {
    const next = { pending: "arrived", arrived: "no_show", no_show: "pending" };
    onUpdate(booking.id, "attendance", next[booking.attendance]);
  };

  const togglePayment = () => {
    onUpdate(booking.id, "payment", booking.payment === "paid" ? "unpaid" : "paid");
  };

  const handleCancel = () => {
    if (window.confirm(
      `Cancel booking ${booking.ref} for ${booking.name}?\n\nTheir spot will be released immediately. This cannot be undone.`
    )) {
      onCancel(booking.id);
    }
  };

  return (
    <div style={{
      background: C.white, borderRadius: 10, border: `1px solid ${C.sand}`,
      overflow: "hidden", transition: "box-shadow 0.2s",
    }}>
      {/* Main row */}
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          padding: "12px 14px", cursor: "pointer",
          display: "flex", alignItems: "center", gap: 10,
        }}
      >
        {/* Group indicator */}
        <div style={{
          width: 6, height: 36, borderRadius: 3, flexShrink: 0,
          background: booking.isPrivate ? C.coral : C.sage,
        }}/>

        {/* Name & package */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              fontFamily: "'DM Sans'", fontSize: 14, fontWeight: 600, color: C.forest,
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>{booking.name}</span>
            {booking.hasMinors && (
              <span title="Group includes minors" style={{ display: "flex" }}>
                {Icons.alert(13, C.gold)}
              </span>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
            <span style={{ fontSize: 13 }}>{booking.icon}</span>
            <span style={{ fontFamily: "'DM Sans'", fontSize: 12, color: C.barkLight }}>
              {booking.package}
            </span>
            <span style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight }}>
              · {booking.guests} guest{booking.guests > 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {/* Quick status */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end", flexShrink: 0 }}>
          <StatusBadge status={booking.attendance} type="attendance"/>
          <StatusBadge status={booking.payment} type="payment"/>
        </div>

        <div style={{ flexShrink: 0, marginLeft: 2 }}>
          {expanded ? Icons.chevUp(C.barkLight) : Icons.chevDown(C.barkLight)}
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div style={{
          padding: "0 14px 14px", borderTop: `1px solid ${C.sand}`,
          paddingTop: 12,
        }}>
          {/* Booking details */}
          <div style={{
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 16px",
            marginBottom: 14,
          }}>
            <div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 10, color: C.barkLight, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Ref</div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 13, fontWeight: 600, color: C.forest, letterSpacing: "0.02em" }}>{booking.ref}</div>
            </div>
            <div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 10, color: C.barkLight, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Time</div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 13, color: C.forest }}>
                {formatTime12(booking.startTime)} – {formatTime12(booking.endTime)}
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 10, color: C.barkLight, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Group</div>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: booking.isPrivate ? C.coral : C.sage }}/>
                <span style={{ fontFamily: "'DM Sans'", fontSize: 13, color: C.forest }}>
                  {booking.isPrivate ? "Private session" : "Group"}
                </span>
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "'DM Sans'", fontSize: 10, color: C.barkLight, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>{booking.isOta ? "Net" : "Total"}</div>
              <div style={{ fontFamily: "'Crimson Pro'", fontSize: 16, fontWeight: 700, color: C.gold }}>
                {booking.netUnknown ? "unknown" : `฿${booking.price.toLocaleString()}`}
              </div>
              {booking.isOta && booking.retail != null && (
                <div style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight }}>
                  guest paid ฿{Number(booking.retail).toLocaleString()}
                </div>
              )}
              {booking.couponCode && booking.discount > 0 && (
                <div style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.sageDark }}>
                  {booking.couponCode} −฿{booking.discount.toLocaleString()}
                </div>
              )}
            </div>
          </div>

          {/* Contact info */}
          {(booking.email || booking.phone) && (
            <div style={{ display: "flex", gap: 14, marginBottom: 12, flexWrap: "wrap" }}>
              {booking.email && (
                <a href={`mailto:${booking.email}`} style={{
                  display: "flex", alignItems: "center", gap: 5,
                  fontFamily: "'DM Sans'", fontSize: 12, color: C.blue,
                  textDecoration: "none",
                }}>
                  {Icons.mail(12, C.blue)} {booking.email}
                </a>
              )}
              {booking.phone && (
                <a href={`tel:${booking.phone}`} style={{
                  display: "flex", alignItems: "center", gap: 5,
                  fontFamily: "'DM Sans'", fontSize: 12, color: C.blue,
                  textDecoration: "none",
                }}>
                  {Icons.phone(12, C.blue)} {booking.phone}
                </a>
              )}
            </div>
          )}

          {/* Notes */}
          {booking.notes && (
            <div style={{
              background: C.goldPale, borderRadius: 8, padding: "8px 12px", marginBottom: 14,
              fontFamily: "'DM Sans'", fontSize: 12, color: C.bark, lineHeight: 1.5,
              borderLeft: `3px solid ${C.gold}`,
            }}>
              {booking.notes}
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={(e) => { e.stopPropagation(); cycleAttendance(); }} style={{
              flex: 1, padding: "10px 12px", borderRadius: 8, cursor: "pointer",
              fontFamily: "'DM Sans'", fontSize: 13, fontWeight: 600,
              border: `1.5px solid ${booking.attendance === "arrived" ? C.sage : booking.attendance === "no_show" ? C.coral : C.sand}`,
              background: booking.attendance === "arrived" ? C.sage : booking.attendance === "no_show" ? C.coralLight : C.white,
              color: booking.attendance === "arrived" ? C.white : booking.attendance === "no_show" ? C.coral : C.bark,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            }}>
              {booking.attendance === "arrived" ? Icons.check(14) :
               booking.attendance === "no_show" ? Icons.x(14, C.coral) :
               Icons.user(14, C.bark)}
              {booking.attendance === "arrived" ? "Arrived ✓" :
               booking.attendance === "no_show" ? "No-show" : "Mark Arrived"}
            </button>
            <button onClick={(e) => { e.stopPropagation(); togglePayment(); }} style={{
              flex: 1, padding: "10px 12px", borderRadius: 8, cursor: "pointer",
              fontFamily: "'DM Sans'", fontSize: 13, fontWeight: 600,
              border: `1.5px solid ${booking.payment === "paid" ? C.sage : C.coral}`,
              background: booking.payment === "paid" ? C.sageLight : C.coralPale,
              color: booking.payment === "paid" ? C.sageDark : C.coral,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            }}>
              {booking.payment === "paid" ? "Paid ✓" : "Mark Paid"}
            </button>
          </div>

          {/* Cancel — deliberately its own low-key row below the two
              routine toggles above, not a third button in that flex
              row: cancelling releases the spot immediately and can't
              be undone, so it shouldn't sit at the same visual weight
              as "Mark Arrived"/"Mark Paid". confirm() below is the
              only guard against a stray tap. */}
          <button onClick={(e) => { e.stopPropagation(); handleCancel(); }} style={{
            width: "100%", marginTop: 8, padding: "8px 12px", borderRadius: 8, cursor: "pointer",
            border: "none", background: "none",
            fontFamily: "'DM Sans'", fontSize: 12.5, fontWeight: 600, color: C.coral,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
          }}>
            {Icons.ban(13, C.coral)}
            Cancel Booking
          </button>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// SLOT CARD — one hourly block with all its bookings
// ══════════════════════════════════════════════════════════════════

function SlotCard({ block, bookings, blockedSlots, onToggleBlock, onUpdateBooking, onCancelBooking, calendar = "herbal" }) {
  const [open, setOpen] = useState(bookings.length > 0);
  const isBlocked = blockedSlots.has(block.time);

  const groupPeople = bookings.reduce((s, b) => s + (b.isPrivate ? 0 : b.guests), 0);
  const privatePeople = bookings.reduce((s, b) => s + (b.isPrivate ? b.guests : 0), 0);

  const allArrived = bookings.length > 0 && bookings.every(b => b.attendance === "arrived");
  const allPaid = bookings.length > 0 && bookings.every(b => b.payment === "paid");

  // Private-booking label — visible on the collapsed header.
  const privateCount = bookings.filter(b => b.isPrivate).length;
  const privateLabel = privateCount === 0 ? null
    : privateCount === 1 ? "Private session" : `${privateCount} private sessions`;

  return (
    <div style={{
      background: C.white, borderRadius: 14,
      border: `1.5px solid ${isBlocked ? C.coral : C.sand}`,
      overflow: "hidden",
      opacity: isBlocked ? 0.7 : 1,
      transition: "all 0.2s",
    }}>
      {/* Slot header */}
      <div
        onClick={() => !isBlocked && setOpen(!open)}
        style={{
          padding: "14px 16px", cursor: isBlocked ? "default" : "pointer",
          display: "flex", alignItems: "center", gap: 12,
        }}
      >
        {/* Time column */}
        <div style={{ minWidth: 70 }}>
          <div style={{ fontFamily: "'Crimson Pro'", fontSize: 18, fontWeight: 700, color: C.forest }}>
            {formatTime12(block.time)}
          </div>
          <div style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight }}>
            – {formatTime12(block.end)}
          </div>
          {privateLabel && (
            <div style={{
              marginTop: 4, display: "inline-flex", alignItems: "center",
              fontFamily: "'DM Sans'", fontSize: 10, fontWeight: 700,
              color: C.coral, background: C.coralPale, border: `1px solid rgba(192,122,110,0.3)`,
              borderRadius: 6, padding: "2px 6px", whiteSpace: "nowrap",
            }}>
              {privateLabel}
            </div>
          )}
        </div>

        {/* Capacity gauge */}
        <div style={{ flex: 1 }}>
          <CapacityGauge group={groupPeople} priv={privatePeople} areas={privateAreas(bookings)} calendar={calendar} blocked={isBlocked}/>
        </div>

        {/* Quick indicators */}
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
          {bookings.length > 0 && (
            <div style={{
              display: "flex", flexDirection: "column", gap: 2, alignItems: "center",
            }}>
              {allArrived && <span style={{ fontSize: 10, color: C.sage }}>✓ all</span>}
              {allPaid && <span style={{ fontSize: 10, color: C.sage }}>💰 all</span>}
            </div>
          )}

          {/* Block/unblock button */}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleBlock(block.time); }}
            title={isBlocked ? "Unblock slot" : "Block slot"}
            style={{
              width: 32, height: 32, borderRadius: 8,
              border: `1px solid ${isBlocked ? C.coral : C.sand}`,
              background: isBlocked ? C.coralPale : "transparent",
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {isBlocked ? Icons.lock(14, C.coral) : Icons.unlock(14, C.barkLight)}
          </button>

          {!isBlocked && bookings.length > 0 && (
            <div style={{ marginLeft: 2 }}>{open ? Icons.chevUp(C.barkLight) : Icons.chevDown(C.barkLight)}</div>
          )}
        </div>
      </div>

      {/* Booking list */}
      {open && !isBlocked && bookings.length > 0 && (
        <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
          {bookings.map(b => (
            <BookingRow key={b.id} booking={b} onUpdate={onUpdateBooking} onCancel={onCancelBooking}/>
          ))}
        </div>
      )}

      {/* Empty state */}
      {open && !isBlocked && bookings.length === 0 && (
        <div style={{
          padding: "12px 16px 18px", textAlign: "center",
          fontFamily: "'DM Sans'", fontSize: 13, color: C.barkLight,
        }}>
          No bookings yet — 16 spots available
        </div>
      )}
    </div>
  );
}
function MonthCalendar({ initialDate, onSelectDate, selectedDateStr = null }) { const [viewYear, setViewYear] = useState(initialDate.getFullYear()); const [viewMonth, setViewMonth] = useState(initialDate.getMonth() + 1); const followKey = initialDate.getFullYear() * 100 + initialDate.getMonth(); useEffect(() => { setViewYear(Math.floor(followKey / 100)); setViewMonth((followKey % 100) + 1); }, [followKey]); const { summary, loading, error } = useAdminMonthSummary(viewYear, viewMonth); const monthLabel = new Date(viewYear, viewMonth - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }); const firstOfMonth = new Date(viewYear, viewMonth - 1, 1); const startWeekday = firstOfMonth.getDay(); const daysInMonth = new Date(viewYear, viewMonth, 0).getDate(); const todayStr = new Date().toISOString().slice(0, 10); const cells = []; for (let i = 0; i < startWeekday; i++) cells.push(null); for (let d = 1; d <= daysInMonth; d++) cells.push(d); const goPrevMonth = () => { if (viewMonth === 1) { setViewMonth(12); setViewYear(y => y - 1); } else setViewMonth(m => m - 1); }; const goNextMonth = () => { if (viewMonth === 12) { setViewMonth(1); setViewYear(y => y + 1); } else setViewMonth(m => m + 1); }; const weekdayLabels = ["S", "M", "T", "W", "T", "F", "S"]; const dotFor = (row) => { if (!row) return null; if (row.blocked_count > 0 && row.total_booked === 0) return C.barkLight; const ratio = row.total_capacity > 0 ? row.total_booked / row.total_capacity : 0; if (ratio >= 1) return C.coral; if (ratio > 0) return C.gold; return C.sageLight; }; return React.createElement("div", { style: { background: C.white, borderBottom: `1px solid ${C.sand}`, padding: "14px 16px 18px" } }, React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 } }, React.createElement("button", { onClick: goPrevMonth, style: { background: "none", border: "none", cursor: "pointer", padding: 4 } }, Icons.chevLeft()), React.createElement("div", { style: { fontFamily: "'Crimson Pro'", fontSize: 17, fontWeight: 700, color: C.forest } }, monthLabel), React.createElement("button", { onClick: goNextMonth, style: { background: "none", border: "none", cursor: "pointer", padding: 4 } }, Icons.chevRight())), React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 6 } }, weekdayLabels.map((w, i) => React.createElement("div", { key: i, style: { textAlign: "center", fontSize: 11, fontWeight: 600, color: C.barkLight } }, w))), React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 } }, cells.map((d, i) => { if (d === null) return React.createElement("div", { key: "blank-" + i }); const dateStr = viewYear + "-" + String(viewMonth).padStart(2, "0") + "-" + String(d).padStart(2, "0"); const row = summary[dateStr]; const isToday = dateStr === todayStr; const isSelected = dateStr === selectedDateStr; const isClosed = !row; const dot = dotFor(row); return React.createElement("button", { key: dateStr, onClick: () => !isClosed && onSelectDate(new Date(viewYear, viewMonth - 1, d)), disabled: isClosed, style: { aspectRatio: "1", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, border: isSelected ? `2px solid ${C.gold}` : isToday ? `1.5px solid ${C.sage}` : "1px solid transparent", borderRadius: 10, background: isToday ? C.sagePale : "transparent", cursor: isClosed ? "default" : "pointer", opacity: isClosed ? 0.35 : 1, fontFamily: "'DM Sans'" } }, React.createElement("span", { style: { fontSize: 13, fontWeight: isToday ? 700 : 500, color: C.forest } }, d), dot && React.createElement("span", { style: { width: 6, height: 6, borderRadius: "50%", background: dot } })); })), loading && React.createElement("div", { style: { textAlign: "center", fontSize: 12, color: C.barkLight, marginTop: 10 } }, "Loading…"), error && React.createElement("div", { style: { textAlign: "center", fontSize: 12, color: C.coral, marginTop: 10 } }, error), React.createElement("div", { style: { display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 14, marginTop: 14, fontSize: 11, color: C.barkLight } }, React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } }, React.createElement("span", { style: { width: 6, height: 6, borderRadius: "50%", background: C.sageLight, display: "inline-block" } }), "Open"), React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } }, React.createElement("span", { style: { width: 6, height: 6, borderRadius: "50%", background: C.gold, display: "inline-block" } }), "Booked"), React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } }, React.createElement("span", { style: { width: 6, height: 6, borderRadius: "50%", background: C.coral, display: "inline-block" } }), "Full"), React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } }, React.createElement("span", { style: { width: 6, height: 6, borderRadius: "50%", background: C.barkLight, display: "inline-block" } }), "Blocked")));  }

// ══════════════════════════════════════════════════════════════════
// MAIN ADMIN DASHBOARD
// ══════════════════════════════════════════════════════════════════

export default function AdminDashboard({ adminName, onSignOut }) {
  const [dayOffset, setDayOffset] = useState(0);
  const [activeTab, setActiveTab] = useState("herbal");
  const [pendingAction, setPendingAction] = useState(null); // booking/slot id currently mid-request, for button disabling
    const [showMonthView, setShowMonthView] = useState(false);
  const [showManualBooking, setShowManualBooking] = useState(false);

  // Compute the actual calendar date from dayOffset (today + N days)
  const viewDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);
  const dateStr = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-${String(viewDate.getDate()).padStart(2, "0")}`;
  const dayLabel = viewDate.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  const { bookings: rawBookings, slots: rawSlots, loading, error, refresh } = useAdminDayData(dateStr);

  const bookings = useMemo(() => rawBookings.map(mapBooking), [rawBookings]);

  const blockedTimesByCalendar = useMemo(() => {
    const map = { herbal: new Set(), aromatherapy: new Set() };
    rawSlots.forEach(s => {
      if (s.is_blocked) map[s.calendar_type]?.add(s.start_time.slice(0, 5));
    });
    return map;
  }, [rawSlots]);

  const aromaScheduled = useMemo(() => getAromaBlocksForDate(viewDate), [viewDate]);
  // Normal aromatherapy hours for this weekday, PLUS any hour that has a
  // special booking made from the admin side outside those hours (e.g. a
  // customer request on a Saturday) — so those bookings are always visible.
  const aromaBlocksToday = useMemo(() => {
    const byTime = new Map(aromaScheduled.map(b => [b.time, b]));
    bookings.filter(b => b.calendar === "aromatherapy").forEach(b => {
      b.blocks.forEach(t => {
        if (!byTime.has(t)) {
          const h = parseInt(t.slice(0, 2), 10) + 1;
          byTime.set(t, { time: t, end: `${String(h).padStart(2, "0")}:${t.slice(3, 5)}` });
        }
      });
    });
    return Array.from(byTime.values()).sort((a, b) => a.time.localeCompare(b.time));
  }, [aromaScheduled, bookings]);

  // Compute per-block booking lists
  const herbalByBlock = useMemo(() => {
    const map = {};
    HERBAL_BLOCKS.forEach(b => { map[b.time] = []; });
    bookings.filter(b => b.calendar === "herbal").forEach(b => {
      b.blocks.forEach(block => {
        if (map[block]) map[block].push(b);
      });
    });
    return map;
  }, [bookings]);

  const aromaByBlock = useMemo(() => {
    const map = {};
    aromaBlocksToday.forEach(b => { map[b.time] = []; });
    bookings.filter(b => b.calendar === "aromatherapy").forEach(b => {
      b.blocks.forEach(block => {
        if (map[block]) map[block].push(b);
      });
    });
    return map;
  }, [bookings, aromaBlocksToday]);

  // Stats
  const stats = useMemo(() => {
    const confirmed = bookings.filter(b => b.attendance !== "no_show");
    const totalGuests = confirmed.reduce((s, b) => s + b.guests, 0);
    // Unknown travel-site net amounts are left out rather than guessed.
    const known = confirmed.filter(b => !b.netUnknown);
    const totalRevenue = known.reduce((s, b) => s + b.price, 0);
    const paidRevenue = known.filter(b => b.payment === "paid").reduce((s, b) => s + b.price, 0);
    const arrivedGuests = confirmed.filter(b => b.attendance === "arrived").reduce((s, b) => s + b.guests, 0);
    return { bookingCount: confirmed.length, totalGuests, totalRevenue, paidRevenue, arrivedGuests };
  }, [bookings]);

  // ── Real action handlers ──
  // Realtime (wired into useAdminDayData) picks up the resulting DB
  // change and refreshes automatically — no local optimistic state
  // needed here, just surface errors if the RPC itself is rejected
  // (e.g. a non-admin session, or a booking that no longer exists).

  const handleUpdateBooking = async (id, field, value) => {
    setPendingAction(id);
    try {
      await adminUpdateBookingStatus(id, { [field]: value });
    } catch (err) {
      alert(`Couldn't update booking: ${err.message}`);
    } finally {
      setPendingAction(null);
    }
  };

  const handleCancelBooking = async (id) => {
    setPendingAction(id);
    try {
      await cancelBookingAsAdmin(id);
    } catch (err) {
      alert(`Couldn't cancel booking: ${err.message}`);
    } finally {
      setPendingAction(null);
    }
  };

  const handleToggleBlock = async (time) => {
    const isCurrentlyBlocked = blockedTimesByCalendar[activeTab]?.has(time);
    setPendingAction(time);
    try {
      await adminToggleSlotBlock(
        dateStr, time, activeTab as any, !isCurrentlyBlocked,
        !isCurrentlyBlocked ? (window.prompt("Reason for blocking (optional):") || undefined) : undefined
      );
    } catch (err) {
      alert(`Couldn't update slot: ${err.message}`);
    } finally {
      setPendingAction(null);
    }
  };

  const handleSignOut = () => {
    if (window.confirm("Sign out of the admin dashboard?")) onSignOut?.();
  };

  const currentBlocks = activeTab === "herbal" ? HERBAL_BLOCKS : aromaBlocksToday;
  const currentByBlock = activeTab === "herbal" ? herbalByBlock : aromaByBlock;

  // "Close the whole day" — there's no separate `blocked_dates` write
  // path anywhere in the app (only the iCal feed reads that table),
  // so this stays a client-side loop over the SAME per-slot
  // `admin_toggle_slot_block` RPC every individual lock button already
  // uses, one call per hourly block of the active calendar/day. The
  // iCal feed already merges contiguous blocked hours into a single
  // VEVENT (see flushSlotRun in the ical route), so OTA partners see
  // one clean "closed" block either way.
  const allBlockedToday = currentBlocks.length > 0 &&
    currentBlocks.every(b => blockedTimesByCalendar[activeTab]?.has(b.time));

  const handleCloseWholeDay = async () => {
    const blocks = currentBlocks;
    if (blocks.length === 0) return;
    const calendarLabel = activeTab === "herbal" ? "Herbal Workshops" : "Aromatherapy";
    const blockedSet = blockedTimesByCalendar[activeTab] || new Set();

    if (allBlockedToday) {
      if (!window.confirm(`Reopen all ${blocks.length} slot${blocks.length === 1 ? "" : "s"} for ${calendarLabel} on ${dayLabel}?`)) return;
      setPendingAction("whole-day");
      try {
        await Promise.all(blocks.map(b => adminToggleSlotBlock(dateStr, b.time, activeTab as any, false)));
      } catch (err) {
        alert(`Couldn't reopen the day: ${err.message}`);
      } finally {
        setPendingAction(null);
      }
      return;
    }

    if (!window.confirm(
      `Close ALL ${blocks.length} slot${blocks.length === 1 ? "" : "s"} for ${calendarLabel} on ${dayLabel}?\n\nExisting bookings are not cancelled — this only stops NEW bookings (direct, OTA, and manual) from being made in this window.`
    )) return;
    const reason = window.prompt("Reason for closing the day (optional):") || undefined;
    const toBlock = blocks.filter(b => !blockedSet.has(b.time));
    setPendingAction("whole-day");
    try {
      await Promise.all(toBlock.map(b => adminToggleSlotBlock(dateStr, b.time, activeTab as any, true, reason)));
    } catch (err) {
      alert(`Couldn't close the day: ${err.message}`);
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="ua-root" style={{
      maxWidth: 600, margin: "0 auto", minHeight: "100vh",
      background: C.parchment, fontFamily: "'DM Sans', sans-serif",
    }}>
      <style dangerouslySetInnerHTML={{ __html: `
        @import url(https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@400;600;700&family=DM+Sans:wght@400;500;600;700&display=swap);
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        button:active { transform: scale(0.97); }
        a { text-decoration: none; }
        /* Phone (default): single column, exactly as before. */
        .ua-side { display: none; }
        /* Laptop / desktop: wide layout with the month calendar as a
           sidebar and Morning/Afternoon sessions side by side. */
        @media (min-width: 1024px) {
          .ua-root { max-width: 1320px !important; box-shadow: 0 0 0 1px ${C.sand}; }
          .ua-mobile-only { display: none !important; }
          .ua-body { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 24px; padding: 20px 24px 0; align-items: start; }
          .ua-side { display: block; position: sticky; top: 16px; border: 1px solid ${C.sand}; border-radius: 14px; overflow: hidden; }
          .ua-main { border: 1px solid ${C.sand}; border-radius: 14px; background: ${C.parchment}; overflow: hidden; }
          .ua-sessions { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
          .ua-session { margin-bottom: 0 !important; }
          .ua-lunch { display: none !important; }
          .ua-legend { margin-top: 20px; }
        }
        /* Big laptop / desktop screens: use the extra width and make all
           text ~15% bigger (zoom scales fonts, icons and spacing together).
           The New Booking popup is not zoomed so it always fits the screen. */
        @media (min-width: 1280px) {
          .ua-root { max-width: 1760px !important; }
          .ua-zoom { zoom: 1.15; }
        }
      ` }} />

      {/* Header */}
      <div className="ua-zoom" style={{
        background: C.forest, padding: "18px 16px 14px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {Icons.leaf(20, "#fff")}
          <span style={{ fontFamily: "'Crimson Pro'", fontSize: 19, fontWeight: 700, color: C.white, whiteSpace: "nowrap" }}>
            Uri Herbs Admin
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {adminName && (
            <span style={{
              fontFamily: "'DM Sans'", fontSize: 12, color: "rgba(255,255,255,0.7)",
            }}>{adminName}</span>
          )}
          {/* Text labels added alongside the icons — icon-only pills
              with just a hover `title` tooltip are effectively
              invisible on a touch device (no hover state), which is
              exactly why these two existing CMS screens went
              unnoticed until asked about directly. */}
          <button
            onClick={() => setShowManualBooking(true)}
            title="New Booking"
            style={{
              background: "rgba(255,255,255,0.12)", border: "none", borderRadius: 20,
              padding: "6px 12px", cursor: "pointer",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Booking
          </button>
          <Link
            href="/admin/content"
            title="Workshop Content"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            {Icons.edit(13)}
            Content
          </Link>
          <Link
            href="/admin/content/blog"
            title="Blog Content"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 016.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
            </svg>
            Blog
          </Link>
          <Link
            href="/admin/coupons"
            title="Coupons"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" />
            </svg>
            Coupons
          </Link>
          <Link
            href="/admin/customers"
            title="Customers — everyone who booked or signed up"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 010 7" /><path d="M18 14.8c1.9.7 3.1 2.5 3.5 5.2" />
            </svg>
            Customers
          </Link>
          <Link
            href="/admin/leads"
            title="Leads from landing pages"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 4h16v16H4z" /><path d="M22 6l-10 7L2 6" />
            </svg>
            Leads
          </Link>
          <Link
            href="/admin/health"
            title="Guest health & allergy forms"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z" />
            </svg>
            Health forms
          </Link>
          <Link
            href="/admin/partners"
            title="Partners (influencers)"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
            </svg>
            Partners
          </Link>
          <Link
            href="/admin/agencies"
            title="Travel agencies"
            style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 20,
              padding: "6px 12px",
              display: "flex", alignItems: "center", gap: 6,
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
            }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
            Agencies
          </Link>
          <button
            onClick={handleSignOut}
            title="Sign out"
            style={{
              background: "rgba(255,255,255,0.12)", border: "none", borderRadius: 20,
              padding: "6px 14px", cursor: "pointer",
              fontFamily: "'DM Sans'", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.85)", whiteSpace: "nowrap",
              display: "flex", alignItems: "center", gap: 6,
            }}>
            Sign Out
          </button>
        </div>
      </div>

      {/* Day navigation */}
      <div className="ua-zoom" style={{
        background: C.white, borderBottom: `1px solid ${C.sand}`,
        padding: "12px 16px", position: "relative",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <button onClick={() => setDayOffset(d => d - 1)} disabled={dayOffset <= 0} style={{
          background: "none", border: "none", cursor: dayOffset <= 0 ? "default" : "pointer",
          opacity: dayOffset <= 0 ? 0.3 : 1, padding: 4,
        }}>{Icons.chevLeft()}</button>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "'Crimson Pro'", fontSize: 18, fontWeight: 700, color: C.forest }}>
            {dayOffset === 0 ? "Today" : dayOffset === 1 ? "Tomorrow" : `+${dayOffset} days`}
          </div>
          <div style={{ fontFamily: "'DM Sans'", fontSize: 12, color: C.barkLight }}>
            {dayLabel}
          </div>
        </div>
        <button onClick={() => setDayOffset(d => d + 1)} style={{
          background: "none", border: "none", cursor: "pointer", padding: 4,
        }}>{Icons.chevRight()}</button>
        {React.createElement("button", { className: "ua-mobile-only", onClick: () => setShowMonthView(v => !v), style: { position: "absolute", right: 16, background: "none", border: "none", cursor: "pointer", padding: 4 } }, Icons.calendar(15, showMonthView ? C.sage : C.barkLight))}
      </div>
      {showMonthView && React.createElement("div", { className: "ua-mobile-only" }, React.createElement(MonthCalendar, { initialDate: viewDate, onSelectDate: (picked) => { const now = new Date(); const diffDays = Math.round((Date.UTC(picked.getFullYear(), picked.getMonth(), picked.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000); setDayOffset(diffDays); setShowMonthView(false); } }))}

      <div className="ua-body ua-zoom">
      <aside className="ua-side">
        {React.createElement(MonthCalendar, { initialDate: viewDate, selectedDateStr: dateStr, onSelectDate: (picked) => { const now = new Date(); const diffDays = Math.round((Date.UTC(picked.getFullYear(), picked.getMonth(), picked.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000); setDayOffset(diffDays); } })}
      </aside>
      <main className="ua-main">

      {error && (
        <div style={{
          margin: "12px 16px 0", padding: "10px 14px", borderRadius: 10,
          background: C.coralPale, border: `1px solid rgba(192,122,110,0.3)`,
          fontFamily: "'DM Sans'", fontSize: 13, color: C.coral,
        }}>
          Couldn't load today's data: {error}. <button onClick={refresh} style={{ color: C.coral, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", padding: 0, font: "inherit" }}>Retry</button>
        </div>
      )}

      {/* Stats bar */}
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr",
        gap: 8, padding: "14px 16px",
      }}>
        {[
          { label: "Bookings", value: loading ? "…" : stats.bookingCount, color: C.forest },
          { label: "Guests", value: loading ? "…" : `${stats.arrivedGuests}/${stats.totalGuests}`, color: C.sage, sub: "arrived" },
          { label: "Revenue", value: loading ? "…" : `฿${(stats.totalRevenue / 1000).toFixed(1)}k`, color: C.gold },
          { label: "Collected", value: loading ? "…" : `฿${(stats.paidRevenue / 1000).toFixed(1)}k`, color: stats.paidRevenue < stats.totalRevenue ? C.coral : C.sage },
        ].map((s, i) => (
          <div key={i} style={{
            background: C.white, borderRadius: 10, padding: "10px 8px",
            textAlign: "center", border: `1px solid ${C.sand}`,
          }}>
            <div style={{ fontFamily: "'Crimson Pro'", fontSize: 20, fontWeight: 700, color: s.color }}>
              {s.value}
            </div>
            <div style={{ fontFamily: "'DM Sans'", fontSize: 10, color: C.barkLight, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 2 }}>
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Calendar type tabs */}
      <div style={{
        display: "flex", padding: "0 16px", gap: 0,
        borderBottom: `1px solid ${C.sand}`,
      }}>
        {[
          { key: "herbal", label: "Herbal Workshops", icon: "🌿", count: bookings.filter(b => b.calendar === "herbal").length },
          { key: "aromatherapy", label: "Aromatherapy", icon: "❋", count: bookings.filter(b => b.calendar === "aromatherapy").length },
        ].map(tab => (
          <button key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              flex: 1, padding: "12px 8px", cursor: "pointer",
              background: "none", border: "none",
              borderBottom: activeTab === tab.key ? `3px solid ${C.sage}` : "3px solid transparent",
              fontFamily: "'DM Sans'", fontSize: 13, fontWeight: activeTab === tab.key ? 700 : 500,
              color: activeTab === tab.key ? C.forest : C.barkLight,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              transition: "all 0.15s",
            }}
          >
            <span>{tab.icon}</span>
            {tab.label}
            <span style={{
              background: activeTab === tab.key ? C.sage : C.sand,
              color: activeTab === tab.key ? C.white : C.barkLight,
              borderRadius: 10, padding: "1px 7px", fontSize: 11, fontWeight: 700,
            }}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Close/reopen the whole day (active tab's calendar) in one tap */}
      {!loading && currentBlocks.length > 0 && (
        <div style={{ padding: "12px 16px 0" }}>
          <button
            onClick={handleCloseWholeDay}
            disabled={pendingAction === "whole-day"}
            style={{
              width: "100%", padding: "11px 14px", borderRadius: 10,
              border: `1.5px solid ${allBlockedToday ? C.sage : C.coral}`,
              background: allBlockedToday ? C.sagePale : C.coralPale,
              cursor: pendingAction === "whole-day" ? "default" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              fontFamily: "'DM Sans'", fontSize: 13, fontWeight: 700,
              color: allBlockedToday ? C.sageDark : C.coral,
            }}>
            {allBlockedToday ? Icons.unlock(14, C.sageDark) : Icons.lock(14, C.coral)}
            {pendingAction === "whole-day"
              ? "Updating…"
              : allBlockedToday
                ? `Reopen entire day — ${activeTab === "herbal" ? "Herbal" : "Aromatherapy"}`
                : `Close entire day — ${activeTab === "herbal" ? "Herbal" : "Aromatherapy"}`}
          </button>
        </div>
      )}

      {/* Session sections */}
      <div style={{ padding: "16px 16px 40px" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "40px 16px", fontFamily: "'DM Sans'", fontSize: 14, color: C.barkLight }}>
            Loading schedule…
          </div>
        ) : activeTab === "herbal" ? (
          <div className="ua-sessions">
            {/* Morning session */}
            <div className="ua-session" style={{ marginBottom: 24 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 10, marginBottom: 12,
              }}>
                <div style={{
                  fontFamily: "'Crimson Pro'", fontSize: 16, fontWeight: 600, color: C.forest,
                }}>Morning Session</div>
                <div style={{ flex: 1, height: 1, background: C.sand }}/>
                <span style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight }}>10 AM – 1 PM</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {HERBAL_BLOCKS.filter(b => b.session === "morning").map(block => (
                  <SlotCard
                    key={block.time} block={block}
                    bookings={herbalByBlock[block.time] || []}
                    blockedSlots={blockedTimesByCalendar.herbal}
                    onToggleBlock={handleToggleBlock}
                    onUpdateBooking={handleUpdateBooking}
                    onCancelBooking={handleCancelBooking}
                  />
                ))}
              </div>
            </div>

            {/* Lunch break */}
            <div className="ua-lunch" style={{
              textAlign: "center", padding: "8px 0 8px",
              marginBottom: 16,
              display: "flex", alignItems: "center", gap: 12,
            }}>
              <div style={{ flex: 1, height: 1, background: C.sand }}/>
              <span style={{
                fontFamily: "'DM Sans'", fontSize: 12, color: C.barkLight,
                background: C.parchment, padding: "0 8px",
              }}>🍜 Lunch Break · 1–2 PM</span>
              <div style={{ flex: 1, height: 1, background: C.sand }}/>
            </div>

            {/* Afternoon session */}
            <div className="ua-session">
              <div style={{
                display: "flex", alignItems: "center", gap: 10, marginBottom: 12,
              }}>
                <div style={{
                  fontFamily: "'Crimson Pro'", fontSize: 16, fontWeight: 600, color: C.forest,
                }}>Afternoon Session</div>
                <div style={{ flex: 1, height: 1, background: C.sand }}/>
                <span style={{ fontFamily: "'DM Sans'", fontSize: 11, color: C.barkLight }}>2 – 5 PM</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {HERBAL_BLOCKS.filter(b => b.session === "afternoon").map(block => (
                  <SlotCard
                    key={block.time} block={block}
                    bookings={herbalByBlock[block.time] || []}
                    blockedSlots={blockedTimesByCalendar.herbal}
                    onToggleBlock={handleToggleBlock}
                    onUpdateBooking={handleUpdateBooking}
                    onCancelBooking={handleCancelBooking}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Aromatherapy tab */
          <div>
            {aromaBlocksToday.length === 0 ? (
              <div style={{
                background: C.mist, borderRadius: 12, padding: "24px 16px", textAlign: "center",
                fontFamily: "'DM Sans'", fontSize: 14, color: C.barkLight,
              }}>Aromatherapy is closed on {viewDate.toLocaleDateString("en-US", { weekday: "long" })}s.</div>
            ) : (
              <>
                <div style={{
                  background: "#F8F0F6", border: "1px solid #E8D8E4", borderRadius: 10,
                  padding: "10px 14px", marginBottom: 16,
                  fontFamily: "'DM Sans'", fontSize: 12, color: "#6A4A62", lineHeight: 1.5,
                }}>
                  {aromaScheduled.length > 0 ? (
                    <><strong>{viewDate.toLocaleDateString("en-US", { weekday: "long" })} schedule:</strong> {formatTime12(aromaScheduled[0].time)} – {formatTime12(aromaScheduled[aromaScheduled.length - 1].end)}. Booking cutoff is 2 hours before session start.</>
                  ) : (
                    <><strong>Special booking:</strong> aromatherapy is normally closed on {viewDate.toLocaleDateString("en-US", { weekday: "long" })}s — this was added from the admin side.</>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {aromaBlocksToday.map(block => (
                    <SlotCard
                      key={`aroma-${block.time}`} block={block}
                      bookings={aromaByBlock[block.time] || []} calendar="aromatherapy"
                      blockedSlots={blockedTimesByCalendar.aromatherapy}
                      onToggleBlock={handleToggleBlock}
                      onUpdateBooking={handleUpdateBooking}
                      onCancelBooking={handleCancelBooking}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      </main>
      </div>

      {/* Legend footer */}
      <div className="ua-legend ua-zoom" style={{
        background: C.white, borderTop: `1px solid ${C.sand}`,
        padding: "14px 16px",
      }}>
        <div style={{
          fontFamily: "'DM Sans'", fontSize: 11, fontWeight: 600, color: C.barkLight,
          textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8,
        }}>Seats per hour</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: C.sage }}/>
            <span style={{ fontFamily: "'DM Sans'", fontSize: 12, color: C.bark }}>Group bookings — up to 12 people per hour</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{
              width: 12, height: 12, borderRadius: 3, background: C.coralPale,
              border: `1px solid rgba(192,122,110,0.4)`,
            }}/>
            <span style={{ fontFamily: "'DM Sans'", fontSize: 12, color: C.bark }}>Private session — takes a table (1–8) or the whole space (9–16)</span>
          </div>
        </div>
      </div>

      <ManualBookingModal
        open={showManualBooking}
        initialDate={dateStr}
        onClose={() => setShowManualBooking(false)}
        onCreated={refresh}
      />
    </div>
  );
}
