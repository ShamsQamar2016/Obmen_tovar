---
name: site-from-idea
description: Turn a business idea into a real, launched website (and optionally an Android app and Telegram bot) for an owner in Uzbekistan who is not a programmer — clarify the idea, pick a proven stack, build in small shippable steps, deploy, and explain everything in plain Uzbek Cyrillic. Use when asked "менга сайт яратиб бер", "шу ғоя бўйича сайт/илова қил", "лойиҳа бошлаймиз", or to start any new web project from an idea.
---

# From idea to a launched site

The owner speaks Uzbek (often Cyrillic, with typos), decides quickly, pays for services himself, and cares about the result, not the code. Reply in **Uzbek Cyrillic**, short and concrete. If he says "факат жавоб бер, ишга киришма" — only answer.

## 1. Clarify the idea (one round, max 4 questions)
Ask only what changes the build: who the users are, the one main action (buy / swap / book / order / read), which languages (default uz Cyrillic + uz Latin + ru; en optional), and whether he needs an app and a Telegram bot now or later. Propose sensible defaults so he can just say "ҳа".

Then write a 1-screen plan: name idea, core pages, the main user flow, what launches in v1 vs later, monthly costs (hosting, domain), and what he must do himself (buy domain, create accounts, enter keys).

## 2. Proven stack (used in Obmen Tovar — works)
- Monorepo: `packages/shared` (types, constants, i18n dictionaries), `apps/api`, `apps/web`, `apps/mobile`.
- **Web:** Next.js (App Router) + Tailwind; server-rendered pages for SEO; `@theme` brand tokens.
- **API:** Fastify + Prisma + PostgreSQL, zod validation, vitest tests with a real test DB.
- **Auth:** Telegram login (most users in Uzbekistan have Telegram), plus email/password; Google optional.
- **App:** Expo (expo-router, expo-updates for OTA). APK via EAS + GitHub Releases first; Google Play later.
- **Bot:** grammy, webhook mode; notifications with buttons that open the site/app.
- **AI (optional):** Claude via the official SDK for moderation, translation, "describe from photo" — suggestions only, never acting for the user.
- **Hosting:** if the product stores personal data of Uzbek citizens (accounts, phones, names), the law requires servers in Uzbekistan → own VPS in an Uzbek data centre with Docker Compose + Caddy (skill `uz-vps-deploy`). For a quick prototype without personal data, Render Blueprint (`render.yaml`, auto-deploy on push) is the fastest. Say which one and why.
- **Phone login:** SMS codes via Eskiz (skill `sms-otp-uz`); Telegram login works meanwhile.
- **AI:** follow `ai-assistant-patterns`. **Launch:** follow `launch-plan-uz`; Play Store: `google-play-release`.
Use something simpler (static site, no DB) when the idea doesn't need accounts or data.

## 3. Build order (each step deployable)
1. Skeleton + design tokens + home page with real copy in all languages → deploy early so he sees a live link.
2. Core data model + main flow end-to-end (create → list → detail → action), with tests.
3. Accounts (Telegram login), profile, "my items/orders".
4. Trust & safety: reports, admin role (admin IDs in env, never in git), moderation of user content.
5. SEO: titles/descriptions per language, sitemap, robots, JSON-LD, category × city pages; Search Console.
6. Telegram bot notifications; channel auto-posting if content is public.
7. Mobile app (OTA for every change; APK only with his permission).
After each step: typecheck, tests, screenshot (mobile 390 px and desktop) and look at it, commit, push, report.

## 4. Design
Distinctive but calm: one brand colour, generous spacing, big tap targets, emoji as icons where it helps, Uzbek labels are long — test wrapping. Same look on web and app. (See the frontend-design skill for aesthetic direction.)

## 5. Rules that always apply
- Secrets (API keys, bot token, DB URL) never go in chat or git; he enters them only in the hosting dashboard's Environment form. Warn him if a screenshot shows a password, card number or someone's email.
- Never ask for card details; he pays for services himself. Don't start paid trials for him.
- Ask before anything public and irreversible (mass messages, posting to channels, publishing to stores, new APK).
- Report what is done, what was verified, what was not, and the exact next step he must take — in plain words, no file names unless he asks.
