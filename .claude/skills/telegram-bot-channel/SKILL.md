---
name: telegram-bot-channel
description: Build and debug Telegram integrations for a marketplace — grammy bot (webhook, login, notifications, deep links), auto-posting listings to a channel, a linked discussion group for comments, and admin rights. Includes Telegram quirks learned the hard way (inline buttons hide the Comments bar, allowed_updates, admin rights). Use for any bot/channel/group task here or in similar projects.
---

# Telegram bot, channel and comments

## Architecture used in Obmen Tovar (`apps/api/src/telegram`, `src/services/channel.ts`)
- grammy bot in webhook mode on Render; `ALLOWED_UPDATES` in `src/index.ts` must list every update type you handle (`message`, `callback_query`, `channel_post`, `edited_channel_post`, `my_chat_member`). A new type is ignored until added there.
- Notifications go through `Notifier` events (`telegram-notifier.ts` builds text + buttons, owner's language). Buttons to the site + "📱 Иловада очиш" via `${web}/open?to=<path>` (opens the app if installed, else the site).
- Channel (`TELEGRAM_CHANNEL`, e.g. `@almashaman_uz`): `ChannelPublisher.sweep()` every 2 min posts ACTIVE listings 10 min–3 days old (`Item.channelState` 0 queued / 1 posted / 2 withdrawn / 3 skip) and deletes closed ones. Channel posts are also mirrored into the site's "Янгиликлар" (ChannelPost table).
- Comments: the discussion group's automatic forward (`is_automatic_forward`, `forward_origin.message_id`) maps a post to `channelThreadId`; replies notify the listing owner (rate-limited).

## Quirks — remember these
- **A channel post with an inline keyboard has no "Comments" bar.** Put links in the caption as `<a href>` instead of buttons. Old posts: edit caption with `reply_markup: { inline_keyboard: [] }`.
- Posts published before the discussion group was linked never get a comment thread.
- Caption ≤ 1024 visible chars (HTML tags/URLs don't count); escape `& < >` in user text.
- Bot rights: in the **channel** — admin with "Post/Edit/Delete messages"; in the **discussion group** — admin, "Delete messages" is enough. Make sure the owner added the right bot (check the @username).
- Deleting old messages can fail (48 h limit in groups); fall back to editing.
- Telegram rate limit ~30 msg/s overall, ~20/min per group: add delays for broadcasts.
- `t.me` may be blocked from the dev container — verify through the owner's screenshots.

## Safety
Never ask for or paste the bot token; it lives only in Render env. Ask before mass messages/broadcasts. The bot never sends offers or messages on a user's behalf.
