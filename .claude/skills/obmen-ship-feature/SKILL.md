---
name: obmen-ship-feature
description: End-to-end workflow for shipping a feature in the Obmen Tovar barter monorepo (Fastify API + Next.js web + Expo app + shared i18n) — API, tests, translations, web and app UI, typecheck, local screenshot, commit, push, OTA, and the report to the owner in Uzbek Cyrillic. Use for any feature or fix request in this repo ("қил", "қўш", "тузат", "сайтда ҳам, иловада ҳам"), and as a template for similar full-stack marketplace projects.
---

# Shipping a feature in Obmen Tovar

The owner writes in Uzbek (often Cyrillic, sometimes with typos). Always reply in **Uzbek Cyrillic**, plain words, no jargon. If the message says "факат жавоб бер, ишга киришма" — answer only, change nothing.

## Repo map
- `packages/shared` — types, `CATEGORIES`, helpers, i18n dictionaries (`src/i18n/{uz,oz,ru,en,zh}.ts`). Build it (`npm run build` inside it) before running the API locally.
- `apps/api` — Fastify + Prisma 6 + Postgres, grammy Telegram bot, vitest. Routes in `src/routes`, logic in `src/services`, helpers in `src/lib`.
- `apps/web` — Next.js 15 (App Router, Tailwind v4, `@theme` tokens in `globals.css`).
- `apps/mobile` — Expo (expo-router, expo-updates). Not an npm workspace: run its commands inside `apps/mobile`.
- Deploy: Render auto-deploys on push to `main`; `prisma migrate deploy` runs on start.

## Order of work
1. **Read first.** Find the existing pattern (grep the route/component) and copy its style: comments in Uzbek Cyrillic, small focused functions, zod parsing via `parse()`, errors via `badRequest/conflict/notFound` with an i18n key.
2. **API.** Change route/service. Schema change → add `prisma/schema.prisma` field + a new folder `prisma/migrations/<YYYYMMDD000000>_<name>/migration.sql` (dated after the last one). One-off data fixes are also migrations (they run once on deploy). Update test fixtures that build full Item objects (e.g. `test/telegram.test.ts`).
3. **Tests.** Add a focused `apps/api/test/<feature>.test.ts` using `setupTestApp()` (`t.login`, `t.createItem`, `t.app.inject`). Postgres must be up: `service postgresql start` (a `P1001` / "Serialized Error" from vitest means it is down). Run `npx vitest run` — all must pass; report the real count.
4. **i18n.** Every user-visible string goes into all 5 dictionaries — see the `obmen-i18n` skill.
5. **Web + app UI.** Implement on both unless told otherwise. Reuse `ItemCard`, `useLoad` (web) / `useFocusLoad` (app), shared helpers. Keep web and app behaviour identical.
6. **Typecheck.** `npx tsc --noEmit` in `apps/api`, `apps/web`, `apps/mobile`.
7. **Look at it.** For visual changes run locally and screenshot with Playwright (see "Local run"). Check the screenshot yourself before saying it works.
8. **Commit + push** to `main` (only after checks pass). Message: imperative summary + why; end with the attribution lines required by the session. Never commit `.env`, tokens, admin IDs.
9. **OTA** if anything in `apps/mobile` or `packages/shared` changed — see `obmen-mobile-release`. A new APK needs explicit permission.
10. **Verify production** where possible (`curl https://obmen-tovar-api.onrender.com/...` after Render deploys; enum/validation changes are a good probe).
11. **Report** in Uzbek Cyrillic: what changed for the user (not file names), how it behaves, what was tested, what you could not verify, and what the owner must do (e.g. "иловани 1–2 марта ёпиб очинг").

## Local run
```bash
service postgresql start
cd packages/shared && npm run build
cd apps/api && npm run build && (nohup node --env-file=.env dist/index.js > /tmp/api.log 2>&1 &)   # :4000
cd apps/web && npx next build && (nohup npx next start -p 3000 > /tmp/web.log 2>&1 &)           # :3000
```
Dev login for scripts: `POST :4000/auth/dev {name}` → token; set `localStorage.obmen_token` in the page; `PATCH /me {ageConfirmed:true}`. If the page renders without CSS, an old `next start` is still running — kill `next-server` and restart.

## Standing rules (from the owner)
- No secrets in chat or git; the owner types keys only into Render's Environment form.
- Never ask for card data; payments are done by the owner.
- AI features suggest; they never send messages/offers on the user's behalf.
- Ask before one-off mass broadcasts (channel posts, Telegram blasts).
- Don't run prettier over the repo. Don't touch unrelated projects/DNS.
- In screenshots from the owner: warn about visible passwords, card numbers, other people's emails.
