---
name: obmen-design
description: Visual design system and UI conventions of Obmen Tovar (brand green, cards, category tiles, badges, buttons) for the Next.js web and the Expo app, so new screens look native to the product on both. Use when building or restyling any screen, component, banner, store graphic or social post for this project. For bold new aesthetics or other projects, combine with the frontend-design skill.
---

# Obmen Tovar design system

## Tokens (keep web and app in sync)
- Brand green `#0d9511`, dark `#0a7a0e`, soft `#e6f6e7`. Web: `--color-brand` in `apps/web/src/app/globals.css` (`@theme`, Tailwind `bg-brand`, `text-brand`, `ring-brand`). App: `apps/mobile/src/lib/theme.ts` `colors`.
- Neutrals: Tailwind stone (`stone-50…900`); app `bg #fafaf9`, `text #1c1917`, `muted #78716c`, `border #e7e5e4`.
- Accents: free/gift = rose (`rose-50/400/500`, 🎁); warnings = amber; info = sky; Telegram `#229ED9`.
- Radius: cards `rounded-2xl` (app 14–16), tiles `rounded-2xl`, pills `rounded-full`.

## Patterns
- Item grid: web `grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4` of `ItemCard`; app 2 columns (`View flex:1 maxWidth:"50%"`).
- Category tiles: emoji in a white rounded square with ring; active = `bg-emerald-50 ring-2 ring-brand`. Web grid 8 columns × 2 rows (don't squeeze into one row — labels collide).
- Buttons: `btn-primary` (brand), Telegram variant (blue), secondary white with stone ring. Primary action full-width on mobile.
- Status badges: Free 🎁 (rose), Reserved, Pending (amber), Removed (red).
- Section headings `text-xl font-bold`, hint text `text-sm text-stone-600`.
- Emoji are part of the voice (🎁 🔄 📍 📱 🐾) — one per label, never doubled.
- Texts are Uzbek-first and long words wrap: test labels in uz/ru at 360 px width.

## Checklist for a new screen
1. Reuse existing components (`ItemCard`, `ItemPhoto`, `Button`, `Field`, `Chips`, `s.*` styles in the app).
2. Same layout on web and app; app respects safe areas and keyboard (`KeyboardSafe`).
3. Empty, loading and error states (`Spinner`/`Loading`, `ErrorView`).
4. Screenshot at mobile (390×844) and desktop (1280×800) and look at it before reporting.
