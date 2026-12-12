---
name: sms-otp-uz
description: Phone-number login with one-time SMS codes in Uzbekistan via Eskiz.uz — template approval, token handling, abuse limits that protect the SMS budget, a daily global cap with admin alerts, Telegram login as a fallback, and a fixed review account for app-store reviewers. Use when adding SMS/phone login or debugging SMS delivery and costs.
---

# SMS login (Eskiz.uz) — AVGO pattern (`apps/api/src/services/sms.ts` in ShamsQamar2016/AVGO)

## Provider
- Eskiz (notify.eskiz.uz): contract in the business's name, balance, sender name (default `4546`), and an **approved template**. The server's `SMS_TEMPLATE` must match the approved text exactly (`{code}` placeholder), e.g. `AVGO: tasdiqlash kodi {code}. Kodni hech kimga bermang.`
- Token lives 30 days: log in on first use, renew once on HTTP 401.
- `SmsSender` interface with `EskizSms` and `ConsoleSms` (dev: prints to the log, keeps the last 100 for tests). `SMS_PROVIDER=console` until the template is approved — users log in via Telegram meanwhile.

## Limits (budget and anti-abuse)
- Per phone: 1 code / 60 s, 5 / hour, 10 / day; 5 attempts per code.
- Per IP: 10 requests / 10 min.
- Global: `SMS_DAILY_LIMIT` (e.g. 300) per day; on reaching it, alert admins in Telegram and keep login working through Telegram.
- Serialize concurrent requests for the same phone; delete code records after 2 days.
- `SMS_DEV_MODE=true` (code returned in the API response) is only for local dev — the server must refuse to start with it in production.

## Store reviewers
`REVIEW_PHONE` + `REVIEW_CODE`: no SMS sent, fixed code, same per-phone limits, not counted in the daily cap; refuse trivial codes (000000, 123456), empty pairs, or an admin's phone.
