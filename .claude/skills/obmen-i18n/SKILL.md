---
name: obmen-i18n
description: Add or change user-visible text in Obmen Tovar across all five languages (uz Cyrillic, oz Uzbek Latin, ru, en, zh), with correct Uzbek spelling and apostrophes, plus the helper script that inserts keys. Use whenever a feature adds a string, error message, button or Telegram text.
---

# Translations (5 languages)

Dictionaries: `packages/shared/src/i18n/uz.ts` (source of truth, Uzbek **Cyrillic**, `as const`), `oz.ts` (Uzbek **Latin**), `ru.ts`, `en.ts`, `zh.ts` (Simplified Chinese). Types come from `uz.ts`, so a key missing from `uz.ts` fails typecheck; a key missing elsewhere falls back silently — always add all five.

## Add keys
Write a JSON file `{ "uz": {key: text}, "oz": {...}, "ru": {...}, "en": {...}, "zh": {...} }` and run:
```bash
python3 .claude/skills/obmen-i18n/scripts/addkeys.py /path/to/keys.json
```
To change an existing text, edit the line in each file (regex replace on `"key": "..."`).

## Conventions
- Key namespaces: `common.*`, `nav.*`, `item.*`, `form.*`, `free.*`, `err.*` (API errors), `bot.*` (Telegram, may contain `<b>` HTML), `channel.*`, `update.*`, `seo.*`, `cat.<id>` (categories).
- Placeholders: `{name}` → `t("key", { name })`.
- Uzbek Latin (`oz`): use **ʻ** (U+02BB) in oʻ / gʻ and **ʼ** (U+02BC) for the tutuq belgisi (eʼlon). Do not use plain `'`.
- Uzbek Cyrillic (`uz`): ў, қ, ғ, ҳ; quotes «...».
- Keep emoji identical across languages; short buttons; same meaning, natural phrasing (not word-for-word).
- Brand stays "Obmen Tovar" / "Обмен Товар"; site almashaman.uz.
- Uzbek user texts are auto-translated by the API (`services/translator.ts`) — that's listing content, not UI keys.
