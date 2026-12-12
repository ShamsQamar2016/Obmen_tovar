---
name: obmen-mobile-release
description: Release changes of the Obmen Tovar Expo Android app — OTA updates (EAS Update, preview channel) after every app/shared change, and the rules for a new APK (needs the owner's explicit permission, version bump, GitHub Release, in-app "new version" prompt). Use after changing apps/mobile or packages/shared, or when the owner asks about app versions/updates.
---

# Mobile release (Expo / EAS)

## OTA (default — no permission needed)
JS/asset changes reach installed apps of the **same runtime version** (`runtimeVersion.policy = appVersion`, so runtime = `version` in `apps/mobile/app.json`).
```bash
cd apps/mobile && EXPO_TOKEN=proxy-injected \
  EXPO_PUBLIC_API_URL=https://obmen-tovar-api.onrender.com EXPO_PUBLIC_WEB_URL=https://almashaman.uz \
  npx -y eas-cli@28.1.1 update --channel preview --environment preview --platform android \
  --message "<short Uzbek description>" --non-interactive 2>&1 | grep -iE "android update id|error"
```
- Typecheck `apps/mobile` first. Report the update id (first 8 chars) and tell the owner to close/open the app 1–2 times.
- The app applies updates itself (`src/lib/updates.ts`): on start, and on resume after 30+ min in background.
- The version shown in the profile stays the same after OTA — that's expected.
- OTA does not reach older runtimes (users on older APKs). They get the Telegram "new app" message instead.

## New APK (ONLY with explicit permission for that version)
Needed when native code changes: new Expo module/plugin, permissions, app.json native config, Expo SDK upgrade.
1. Ask the owner first; say why OTA is not enough.
2. Bump `version` in `apps/mobile/app.json` (this also starts a new runtime).
3. Build the APK on EAS: `cd apps/mobile && EXPO_TOKEN=proxy-injected npx -y eas-cli@28.1.1 build --platform android --profile preview --non-interactive` (profile `preview` = APK, channel `preview`; `production` = Play app-bundle).
4. Run the GitHub workflow **Publish APK** (`.github/workflows/publish-apk.yml`, manual) with the Expo artifact URL and the version. It creates Release `vX.Y.Z` with `obmen-tovar.apk` (the site and the in-app prompt link to `releases/latest/download/obmen-tovar.apk`) and, if ticked, calls `POST /app-release/notify` → Telegram message to users (once per version).
5. Installed apps check `GET /app/latest` (cached GitHub latest) and show the "📲 Янги версия чиқди" dialog (`src/lib/app-version.ts`; "Кейинроқ" snoozes 3 days).
6. Publish an OTA for the new runtime too if later JS changes follow.

Google Play would give silent auto-updates, but needs a Play Console account (owner pays) — only if the owner decides.
