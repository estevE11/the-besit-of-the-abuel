# The Besit of The Abuel

A phone-first, private poop tracker for a small circle of friends. React + TypeScript + Vite, Supabase Auth/Postgres/Storage, and Vercel Functions.

The app is available in **English and Spanish**. Use the EN/ES selector in the top bar, or the full language selector in Settings. It defaults to Spanish on Spanish-language devices and remembers explicit choices per device, including offline. Changing languages preserves drafts and never translates or modifies user-written titles, comments, locations, or stored timestamps. Dates, numbers, accessibility labels, install instructions, and Wrapped exports use the selected language. Push language is stored per device subscription, so changing a device's preference updates its future notifications without prompting for permission again.

**Español:** cambia entre EN y ES en la barra superior o elige Español en Ajustes. La preferencia se guarda en este dispositivo y funciona sin conexión.

- Feed is the opening page. Primary navigation is Feed → Log a shit → Stats. Circle and the yearly review are in the left menu only. Feed shows personal all-time totals, the personal weekly summary, then the filtered activity list. Logging dedicates the content area to the form.
- The logging form follows the supplied paper sketch: date/time, five stars, name, side-by-side type/photo tiles, Blood/Perfect and Fake/Terrible smell toggle rows, an always-visible comment, and a location panel. It uses bold black outlines, dotted paper, and a self-hosted handwritten font that is also cached offline. Tap a selected star again to reset to zero.
- Quick logs with **multiple Bristol types**, 0–5 stars, optional name/comment/photo/location, and off-by-default flags.
- False alarms disable all detail inputs and save only the timestamp, timezone, visibility, and fake status.
- UTC instants plus an IANA timezone and original local date. Explicit handling of skipped/repeated daylight-saving times.
- Invite links, friend feed, high fives, per-friend notification controls, and private entries.
- Owner-only photos. New GPS pins on circle entries are shared only with accepted friends; private entries and older locations stay private. Exact coordinates are served separately from photo paths.
- Automatic GPS on the logging form and submit; a real current-location map, plus zoom-dependent count clusters in Stats. Repeat visits within 40 metres stay grouped.
- Live updates, personal/friend statistics, and annual Wrapped with a downloadable PNG.
- Installable PWA. Offline logs (including photo blobs) queue in IndexedDB and sync while the signed-in app is open online. Signing out clears unsynced logs.
- Clearly labeled, locally persistent demo available before signing in. Demo entries never enter the live database.

## Local development

Use Node 22.12+ (Node 24 LTS recommended).

```sh
npm ci
cp .env.example .env.local
# Add Supabase and VAPID values to .env.local.
npm run dev
```

Without Supabase environment variables, the app runs in demo mode. Vite serves the frontend only. Use `vercel dev` to exercise local `/api` functions, or use a preview deployment.

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

Tests cover mixed-type totals, false-alarm normalization, zero ratings, both Chicago and Madrid DST transitions, year boundaries, push endpoint validation, core desktop/mobile logging flows, photo attachments, and 320 px layouts.

## Supabase setup

Use a dedicated **Free** organization/project. Vercel hosting does not require the paid Supabase Marketplace integration. Supabase limits accounts to two active free projects, including owner/admin memberships in other organizations.

1. Apply all SQL files in `supabase/migrations` in filename order in the Supabase SQL editor, or use `supabase db push` against this project's database. Later migrations add mixed-type editing, notification language, shared map pins, and notification preferences.
2. In Authentication → URL Configuration, set the Site URL to your production Vercel URL and allow the same URL for confirmation/password recovery redirects. Add preview domains only if desired.
3. Set a minimum password length of 10 characters. Configure custom SMTP and set `VITE_EMAIL_RECOVERY_ENABLED=true` if you want email verification and password reset for friends outside the Supabase organization. Supabase’s built-in email sender has delivery restrictions. For a small private group you may disable email confirmation; password login still works, but email ownership is not verified.
4. Generate VAPID keys once: `npx web-push generate-vapid-keys`. Use the same public key for `VITE_VAPID_PUBLIC_KEY` and `VAPID_PUBLIC_KEY`; keep `VAPID_PRIVATE_KEY` server-only.
5. Keep the migration’s RLS policies and private bucket. Never expose the service-role key through a `VITE_` variable.

The migration creates profiles, directed mutual friendships, private invite codes, shared entries, owner-only entry details, device subscriptions, and high fives. Entry writes use an atomic, idempotent `save_entry` RPC. An entry with types `[3,5]` counts as **one** dump, and once under each type in the distribution. False alarms never count as dumps; they trigger push only for recipients who explicitly enable false-alarm notifications.

## Deploy to Vercel

Repository: [estevE11/the-besit-of-the-abuel](https://github.com/estevE11/the-besit-of-the-abuel) (private).

The existing Vercel project is connected to this repository. **Pushes to `main` trigger production deployments** at [daily-dump-lac.vercel.app](https://daily-dump-lac.vercel.app). Supabase and VAPID credentials stay in Vercel environment variables and the ignored local `.env.local`; never commit them to GitHub.

For manual deployment or setting up another environment:

```sh
vercel link
# Set the variables from .env.example for the desired deployment environments.
vercel deploy --prod
```

`vercel.json` includes SPA routing, serverless API functions, security headers, and no-cache service worker updates. `npm run build` makes app icons and stamps the worker cache with the build fingerprint.

Server variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.

Browser variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.

The Photo tile opens an in-app rear-camera preview with permission, captures a JPEG frame without handing off to another Android app, and stops its stream on capture, close, or backgrounding. A native camera picker is available if camera access fails; the gallery remains a separate input.

Photos are resized to a maximum 1200 px and re-encoded as JPEG before upload, stripping source metadata. Uploads are limited to 5 MB by the private storage bucket. Deleting a log removes its photo; deleting an account removes all photos and cascades its records. Export downloads your profile and entries; photo binaries are not included.

## Push notifications

On iPhone/iPad, use Safari → Share → Add to Home Screen, open the installed app, then enable friend notifications. Android and desktop can enable notifications in a supporting browser. Permission is requested only after tapping a button.

Push is sent by the authenticated Vercel entry endpoint using `waitUntil`, after a successful new shared log. Recipient preferences and friendship are checked on the server. Titles use one or two short category words in both languages. The body starts with the varied, personalized sentence (author name, optional poop name and highlights), followed by any other details; filler text is omitted. Wording varies deterministically by entry. A leading 📷 indicates an attachment, but image data, URLs, coordinates and addresses never enter the push payload. False alarms are off by default per recipient (`push_fake_enabled`), while global notifications and per-friend mute still apply. Unusual-place copy requires at least three visits in a dominant usual area in the previous 90 days (up to 200 shared GPS logs), a move of over 750 m, and no known regular place within 200 m. Only opted-in shared map points are used. Tapping a notification opens its specific log, reusing an existing app window when possible. Signed-out users return to the log after sign-in; deleted or unshared logs show an unavailable state. Expired endpoints are removed. A failed delivery does not undo a saved entry; delivery is best effort rather than a durable job queue.

The service worker caches **only** the app shell and static assets. It never caches API responses, health records, authentication traffic, or private images.

## Notes

The Bristol descriptions describe physical appearance; the app does not infer a diagnosis from a type or flag. Photos usually consume the free storage quota before text entries do. Free Supabase projects can pause after a period of inactivity.

## This deployment

Production: https://daily-dump-lac.vercel.app

Supabase project: `gwvshbpkhtykqsguaulc` in the standalone Free organization `daily-dump`. The existing `bm-la-roca-espais-dev` project was paused with permission to free an active-project slot; its data was preserved. The club production project was not changed. Resuming the development project requires a free slot or another plan.

Live authentication uses passwords with a 10-character minimum. Email confirmation is disabled so the small group can register without an SMTP provider; email ownership is not verified. Recovery UI stays hidden until custom SMTP is configured.

For repeatable live verification against this dedicated project, `node --env-file=.env.local scripts/check-live.mjs` verifies RLS and storage using disposable accounts. Set `LIVE_URL` to also test the production entry API. `node --env-file=.env.local scripts/check-phone.mjs` checks a phone signup, mixed logging and editing, Chicago friend invites, and offline sync. Both scripts remove their temporary accounts afterward.
