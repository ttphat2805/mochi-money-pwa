# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** MoneyApp
**Generated:** 2026-07-11 17:39:25
**Category:** Banking/Traditional Finance

---

## Global Rules

### Themes & Color Tokens

Two themes share one token set (`src/index.css`): **dark** (default `@theme`
values) and **light** (`:root[data-theme="light"]`). The user picks Sáng / Tối /
Theo máy in Settings; `lib/theme.ts` sets `data-theme` on `<html>` (an inline
script in `index.html` does it before first paint). Visual reference: soft-UI
blue — accent band header, rounded content sheet, white cards with soft blue
shadows, round raised FAB.

| Role | Dark | Light | Token |
|------|------|-------|-------|
| Page background | `#0A0F1E` | `#EEF3FC` | `--color-bg` |
| Card | `#131B33` | `#FFFFFF` | `--color-card` |
| Surface / pressed | `#0D1428` / `#1C2644` | `#F5F8FE` / `#E6EDFA` | `--color-surface`, `--color-surface2` |
| Text | `#F8FAFC` | `#1B2540` | `--color-text` |
| Muted / hint text | `#94A3B8` / `#7D8BA1` | `#5A6785` / `#5F6C88` | `--color-text-muted`, `--color-text-hint` |
| Accent (fills, user-customizable) | `#3A6DF0` | `#3A6DF0` | `--color-accent`, `--color-accent-rgb` |
| Accent-toned text | lighter shade | deeper shade | `--color-accent-dark` (computed for ≥4.5:1) |
| Neutral fills | white 6% / 11% | navy 5% / 9% | `--color-fill`, `--color-fill-strong` |
| Borders | white 8% / 16% | navy 10% / 18% | `--color-border`, `--color-border2` |
| Danger fill / text | `#DC2626` / `#F87171` | `#DC2626` / `#DC2626` | `--color-danger`, `--color-danger-text` |
| Warning fill / text | `#F59E0B` / `#FBBF24` | `#D97706` / `#B45309` | `--color-warning`, `--color-warning-text` |
| Success / info | `#10B981` / `#60A5FA` | `#15803D` / `#2563EB` | `--color-success`, `--color-info` |
| Debt book | `#34D399` / `#FB7185` | `#047857` / `#E11D48` | `--color-lend`, `--color-borrow` |
| Shadow tint | black | navy-blue | `--shadow-rgb` (use `rgba(var(--shadow-rgb), a)`) |

**Rules**
- Never use `white/N`, `black/N`, raw hex or `rgba(255,255,255,…)` on neutral
  surfaces — use the tokens above. White is fine only on accent/colored fills
  and on the accent band (`.app-frame`).
- Accent-toned text uses `text-accent-dark` / `var(--color-accent-dark)`,
  never the raw accent (fails contrast on dark cards).
- Scrims behind sheets/dialogs stay black in both themes.
- Default accent `#3A6DF0` keeps white button text at ≥4.5:1.

### Layout Surfaces (`src/index.css`)

| Class | Use |
|-------|-----|
| `.app-frame` | Accent gradient band behind the status bar (navy in dark) |
| `.app-band` / `.app-statusbar` | Band height above the sheet / sticky status-bar strip on Home |
| `.app-sheet` | Rounded (32px) content sheet rising over the band |
| `.glass` | Default card (white + soft shadow on light, glass on dark) |
| `.glass-strong` | Elevated sticky surfaces |
| `.glass-accent` | Accent-gradient hero card |
| `.glass-on-accent` | Frosted tile placed on the accent band (white content) |
| `.soft-tile` | Small square control (back button, header icons) |
| `.shadow-card` | Theme-aware card shadow |

### Typography

- **Heading Font:** Varela Round
- **Body Font:** Nunito Sans
- **Mood:** soft, rounded, friendly, approachable, warm, gentle
- **Google Fonts:** [Varela Round + Nunito Sans](https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@300;400;500;600;700&family=Varela+Round&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@300;400;500;600;700&family=Varela+Round&display=swap');
```

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #059669;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #1E40AF;
  border: 2px solid #1E40AF;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #0F172A;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #1E40AF;
  outline: none;
  box-shadow: 0 0 0 3px #1E40AF20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Bento Grids

**Keywords:** Apple-style, modular, cards, organized, clean, hierarchy, grid, rounded, soft

**Best For:** Product features, dashboards, personal sites, marketing summaries, galleries

**Key Effects:** Hover scale (1.02), soft shadow expansion, smooth layout shifts, content reveal

### Page Pattern

**Pattern Name:** Bento Grid Showcase

- **Conversion Strategy:** Scannable value props. High information density without clutter. Mobile stack.
- **CTA Placement:** Floating Action Button or Bottom of Grid
- **Section Order:** 1. Hero, 2. Bento Grid (Key Features), 3. Detail Cards, 4. Tech Specs, 5. CTA

---

## Anti-Patterns (Do NOT Use)

- ❌ Playful design
- ❌ Poor security UX
- ❌ AI purple/pink gradients

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Checked in BOTH light and dark themes: text contrast 4.5:1 minimum
- [ ] No hard-coded white/black alpha or hex on neutral surfaces (use tokens)
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

## Brand & Mascot

- **Mochi** — a round white rice-cake character with pink cheeks hugging a gold "đ" coin.
- Master artwork: `design-system/moneyapp/brand/mochi-icon.svg` (blue tile `#5B8BFF → #2F58C4`).
- App icons in `public/` are generated from it: `node scripts/generate-icons.mjs`
  (icon/apple-touch fill the tile; the maskable variant keeps the mascot inside the 80% safe circle).
- In-app: `<MochiMascot />` (`src/components/MochiMascot.tsx`) — no tile, optional bob/blink
  animation (off under reduced motion), `withCoin={false}` for non-money empty states.
  Used in the Home top bar, the first-run screen and calendar empty states.

