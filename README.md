# Mayday.land

「Toulou」online chatroom.

![screenshot](screenshot.jpg)

## Stack

- Cloudflare Workers + Durable Objects: one `ChatRoom` object holds every WebSocket (with hibernation), the short-term history in SQLite, and the opening-hours alarm
- Static assets on the same Worker, built by Vite
- React 19 + Tailwind CSS 4

## Development

```sh
bun install
cp .dev.vars.example .dev.vars   # local ADMIN_TOKEN and optional Tencent credentials
bun run dev                      # cf dev: Vite + Workers runtime; the room is always open in dev
bun run check                    # generate Worker types, type-check
bun test
```

`cloudflare.config.ts` is evaluated by Node; run the `cf` CLI through the package scripts or `npx cf`, not `bun --bun`.

## Deploy

Set `ADMIN_TOKEN`, `TMS_SECRET_ID` and `TMS_SECRET_KEY` as encrypted secrets for the `mayday-chatroom` Worker in the [Cloudflare dashboard](https://developers.cloudflare.com/workers/configuration/secrets/#secrets-on-deployed-workers). Keep credentials out of source control.

```sh
npx cf auth login
bun run deploy
```

## Configuration

Set in `cloudflare.config.ts`:

| Binding | Default | Meaning |
| --- | --- | --- |
| `OPEN_HOURS` | `10-2` (`""` in dev) | Open ranges in `TIMEZONE` local hours, e.g. `23-4` or `12-14,20-24`; empty = always open. History is cleared each time the room closes. |
| `TIMEZONE` | `Asia/Shanghai` | IANA zone for `OPEN_HOURS` |
| `MAX_BROADCAST_PER_SEC` | `5` | Room-wide cap on broadcast messages per second |
| `ADMIN_TOKEN` | secret | Bearer token for the admin API; admin is disabled while empty |
| `TMS_SECRET_ID`, `TMS_SECRET_KEY` | secrets | Tencent Cloud credentials with permission to call [TextModeration](https://cloud.tencent.com/document/api/1124/51860) |
| `TMS_ENDPOINT` | `tms.tencentcloudapi.com` | Tencent API hostname only. Requests use the Shanghai region (`ap-shanghai`). |
| `TMS_BIZ_TYPE` | `1804785031088967680` | Optional Tencent moderation policy ID. Leave empty to omit `BizType`. |

### Moderation

Local keywords run first. Matching names are rejected and matching messages are echoed only to the sender. Neither is submitted to Tencent.

With both credentials set, the Worker sends all names (including `胡萝卜`) and messages of at least two Unicode code points to TMS after normalization and local checks. It sends no IP address or user ID in the payload. To limit paid name checks, each IP can make a burst of eight join attempts, refilling at one per second.

- `Pass` allows the name or message.
- `Review` and `Block` reject the name or replace the message with `***` in broadcasts, history and chat logs.
- Missing credentials, API errors, unexpected responses and a three-second timeout leave only the local keyword filter in effect. Check Worker logs for `[TMS]` warnings if moderation appears inactive.

## HTTP API

| Route | |
| --- | --- |
| `GET /api/ws?name=&suffix=&color=&since=` | WebSocket; protocol in `src/shared/protocol.ts` |
| `GET /api/online` | `{ online, open, lastChange, nextChange, hours, timeZone }`: room status for the lobby (`lastChange` / `nextChange` bound the current open or closed period in epoch ms, `null` when always open) |
| `GET /api/history?before=<seq>&limit=<n>` | Older messages, `{ messages, hasMore }` |
| `GET /toulou` | ANSI art for `curl` |
| `GET` / `PUT /api/admin/keywords` | Blocked keywords, one per line (`PUT` replaces the list; matches are shown only to their sender) |
| `DELETE /api/admin/messages/<seq>` | Remove a message from history and from connected clients |

Admin routes require `Authorization: Bearer <ADMIN_TOKEN>`.

## Credits

- [RS.Mayday.Toulou](https://github.com/RingoStudio/RS.Mayday.Toulou)
- [Cubic-11](https://github.com/ACh-K/Cubic-11)
