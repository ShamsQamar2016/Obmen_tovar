---
name: launch-plan-uz
description: Plan and run the launch of a web/app product in Uzbekistan for a non-programmer owner — a staged checklist that says who does each step (Siz / Men / Birga), accounts and purchases, legal requirements (personal data stored on servers in Uzbekistan, pd.gov.uz registry, privacy policy, account deletion), soft launch, Google Play timeline, monitoring. Use when a project is "ready" and needs to go live, or the owner asks "энди нима қиламиз", "қачон ишга туширамиз".
---

# Launch plan for Uzbekistan (pattern from the AVGO project)

Write the plan as a file in the repo (`docs/ishga-tushirish.md` or similar) in the owner's language, with checkboxes, and keep it updated as steps are done ("Bajarilgan" section at the end). Each step is marked:
- **Siz** — only the owner can do it (accounts, payments, documents, legal entity);
- **Men** — Claude does it;
- **Birga** — together in chat, step by step.

Start the file with the safety rule: passwords, tokens and API keys are never written in chat — only into the server `.env` / hosting dashboard. Server IP, bot username, Expo username are fine to share.

## Stages
| # | What | Who | Time |
|---|---|---|---|
| 0 | Decisions: whose name the service runs under (individual entrepreneur / LLC — needed for SMS contract, privacy policy, data registry), Google Play account type, support email/phone | Siz | day 1 |
| 1 | Accounts & purchases in parallel: domain (.uz via a local registrar, auto-renew + WHOIS privacy), server, Telegram bot (@BotFather — share only the username), Anthropic API key with a monthly spend limit, SMS provider (Eskiz) contract + template, Google Play Console ($25, identity check takes days — start early), Expo account, GitHub Dependabot alerts | Siz | 1–3 days |
| 2 | Server + site live, keys into `.env`, health checks, first backup and a test restore, uptime monitoring | Birga | 1–2 h |
| 3 | Soft launch: friends, first 20–30 businesses/users; fix what they hit | Birga | 1–2 weeks |
| 4 | Legal: register the personal-data database in the state registry (pd.gov.uz, notification procedure); add owner name + STIR to the privacy policy | Siz, Claude helps | alongside 1 |
| 5 | Mobile app on Google Play (see google-play-release) | Birga | 3–4 weeks |
| 6 | Public launch | Birga | after 3 and 4 |

## Legal must-haves (Uzbekistan)
- The Law "On personal data" requires citizens' personal data to be stored on servers **physically in Uzbekistan** → host on a local data centre VPS (see uz-vps-deploy), not abroad. Say this in the privacy policy. If a project already runs abroad (e.g. Render/Frankfurt), flag the risk to the owner and plan a migration before growth.
- Privacy policy page (`/privacy`) with a "last updated" date constant; account deletion inside the app **and** a public `/delete-account` page (stores require it). Deletion removes the user's content and photos, cancels open orders, informs the other party.
- Backups keep deleted data at most 30 days (promise in the policy) — enforce in the backup script.
- Don't send customers' names/phones to the AI provider.
- Later: terms of service (oferta), analytics (mention in the policy when added).

## Owner communication
One stage at a time; tell him exactly what to click and what to send back. Ask for screenshots of tariffs/forms when unsure; warn about secrets visible in screenshots.
