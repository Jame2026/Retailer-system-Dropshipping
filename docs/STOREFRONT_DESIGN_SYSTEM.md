# VOISEN Storefront Design System

Strict UI specification for customer-facing pages (`data-theme="dropship"`). Keep rules small, legible, accessible (`>= 4.5:1` contrast, `>= 44px` tap targets), and product-first.

---

## 1. Colour Roles

| Role | CSS Token | Value | Purpose & Contrast |
|---|---|---|---|
| Primary | `--color-primary` | `#0E7C70` | Primary CTAs, active chips, links (`>= 5.0:1` with white text) |
| Primary Hover | `--color-primary-dark` | `#0A6B61` | Hover and active press on primary buttons |
| Primary Tint | `--color-primary-tint` | `#F0FAF9` | Subtle selected surfaces and icon halos |
| Sale / Danger | `--color-sale` | `#D93A36` | Real discount badges and validation errors (`4.8:1` white text) |
| Surface | `--color-surface` | `#F1F5F7` | Page background (`bg-surface` / `bg-base-200`) |
| Card | `--color-card` | `#FFFFFF` | Cards, inputs, drawers, popovers |
| Ink | `--color-ink` | `#0F3D3E` | Display headings and dark headers |
| Body Strong | `--color-body-strong` | `#0F172A` | Product titles, prices, body copy |
| Muted | `--color-muted` | `#55646C` | Secondary metadata and labels (`>= 5.3:1` on surface, `6.0:1` on white) |
| Border | `--color-line` | `#E3E9EC` | Hairline borders and dividers (`border-line`) |

---

## 2. Type Scale (5 Sizes)

Font families: `'Figtree'` (body/UI) and `'Plus Jakarta Sans'` (headings).

| Token / Class | Size / Line-Height | Usage |
|---|---|---|
| `text-ds-caption` | `12px` / `16px` | Badges, helper labels, metadata |
| `text-ds-body` | `14px` / `20px` | Product titles, controls, body copy |
| `text-ds-subhead` | `16px` / `24px` | Prices, drawer titles, subheadings |
| `text-ds-title` | `20px` / `28px` | Section headings |
| `text-ds-display` | `28px` / `34px` | Banner titles, product H1 |

---

## 3. Spacing, Radius & Shadows

- **Spacing (4px base)**: `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`.
- **Radius (3 values)**:
  - `--radius-input: 8px` (`rounded-input`) — inputs, selects, inline tags
  - `--radius-card: 14px` (`rounded-card`) — cards, panels, dialogs, empty states
  - `--radius-pill: 999px` (`rounded-pill`) — primary/secondary pills, chips, category circles
- **Shadow (2 levels)**:
  - `--shadow-card` (`0 2px 10px rgba(15, 61, 62, 0.06)`) — resting card elevation
  - `--shadow-card-hover` (`0 10px 24px rgba(15, 61, 62, 0.12)`) — hover, drawers, toasts

---

## 4. Motion & Focus Rules

- **Duration**: `150ms` to `240ms`.
- **Easing**: `ease-out` (`cubic-bezier(0, 0, 0.2, 1)`). **No bounce or overshoot.**
- **Reduced motion**: Every transition and animation collapses under `@media (prefers-reduced-motion: reduce)`.
- **Focus**: Single soft ring via `.ds-focus` (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white`). Never render heavy black focus boxes.

---

## 5. Standardised Components & Required States

| Component | File | Variants / Notes |
|---|---|---|
| `Button` | `client/src/components/common/Button.tsx` | `primary`, `secondary`, `quiet` (plus `outline`/`ghost`/`danger`), `isLoading`, `disabled` |
| `Input` | `client/src/components/common/Input.tsx` | `min-h-[44px]`, label, `error`, `helperText`, `disabled`, focus ring |
| `Select` | `client/src/components/common/Select.tsx` | `min-h-[44px]`, label, `error`, `disabled`, focus ring |
| `Chip` | `client/src/components/common/Chip.tsx` | `filter` (`aria-pressed`) & `removable` (`X` button), hover/focus/active/disabled |
| `Badge` | `client/src/components/common/Badge.tsx` | `default`, `primary`, `sale`, `success`, `warning`, `error`, `info` (`>= 4.5:1` contrast) |
| `ProductCard` | `client/src/components/storefront/ProductCard.tsx` | Image (white surface, SVG fallback), 2-line title, price (+ real `-X%` only), 1 action, no fake stars/badges |
| `SectionHeader` | `client/src/components/storefront/SectionHeader.tsx` | 1–3 word heading + optional `"See all"` link |
| `EmptyState` | `client/src/components/common/EmptyState.tsx` | Icon, clear heading, 1-line guidance, optional quiet/secondary CTA + suggestions slot |
| `ErrorState` | `client/src/components/common/ErrorState.tsx` | `banner` & `card` variants with Retry action (`disabled` while retrying) |
| `Skeleton` | `client/src/components/common/Skeleton.tsx` | `ProductCardSkeleton`, `ProductGridSkeleton` matching final card layout |
| `Toast` | `client/src/context/NotificationContext.tsx` | `success`, `error`, `warning`, `info` (`aria-live="polite"`, >= 36px dismiss) |
