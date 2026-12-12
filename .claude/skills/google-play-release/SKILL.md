---
name: google-play-release
description: Publish an Expo/React Native Android app on Google Play from Uzbekistan — store listing texts (uz/ru, length limits), icon/feature graphic/screenshots, App access for reviewers when login is by SMS, Data safety answers, content rating, permissions, closed testing (12 testers × 14 days for personal accounts), production review. Use when preparing or updating a Play Store release or answering Play Console forms.
---

# Google Play release (AVGO pattern — see `docs/play-store/README.md` in ShamsQamar2016/AVGO)

Keep all store materials in the repo (`docs/play-store/`): files, texts, and the answers to every Play Console form, so updates are copy-paste.

## Account and timeline
- Personal developer account ($25 once, identity check takes days): before production you need a **closed test with ≥12 testers for 14 consecutive days** — recruit 15–20 (family, friends, partners) so a drop-out doesn't restart the clock. Organisation account skips this but needs an LLC + D-U-N-S number.
- Builds: `eas build -p android --profile preview` (APK to test on a phone) → `--profile production` (AAB) → closed testing track → production application → review (usually a few days). iOS later: Apple Developer $99/year, `eas build -p ios` + `eas submit`.

## Materials
| File | Where | Size |
|---|---|---|
| icon-512.png | App icon | 512×512 PNG with alpha |
| feature-graphic-uz/ru.png | Feature graphic | 1024×500 PNG, no alpha |
| screenshots/uz, /ru 01–07 | Phone screenshots | 1080×1920 JPEG, from the real app with demo data |
Name ≤ 30 chars, short description ≤ 80, full ≤ 4000. Uzbek may be missing from Play's language list — then primary = ru-RU and the full description carries Uzbek + `———` + Russian; use Uzbek graphics anyway.

## Forms
- **App access**: reviewers can't receive Uzbek SMS → a dedicated review phone + fixed 6-digit code on the server (`REVIEW_PHONE`, `REVIEW_CODE`; reject trivial codes, same rate limits). Give step-by-step English instructions naming the Uzbek buttons ("Kirish", "Kod olish") and how to delete the account.
- **Data safety**: declare only what the code really collects; service providers acting for you (SMS gateway, Telegram, AI API) are not "sharing"; user-initiated transfers (order → seller gets name/phone) are not sharing; AI chat and search processed ephemerally if not stored. All traffic HTTPS. Delete-account URL required.
- Content rating: users interact/exchange content = Yes. Target audience 18+ (or 16+ per the product). Ads No. Advertising ID No.
- **Permissions**: request the minimum (location only while in use, camera; media only on old Android). Block unneeded ones in `app.json` (`blockedPermissions`, e.g. SYSTEM_ALERT_WINDOW) so no extra declarations are needed.
- Privacy policy URL and delete-account URL must open publicly and show the support contacts.

## After launch
Update screenshots when the UI changes noticeably; keep Data safety in sync with the privacy policy; OTA updates continue to work for JS changes (same runtime).
