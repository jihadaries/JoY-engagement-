# Jihad & Yasser — engagement invitation

The engagement (خطوبة) invitation site: personal links, a scroll-driven botanical story, the
event details and an RSVP with the surprise words. Behind it are a private organizer view and its exports.

Arabic first, with English as an equal alternative. Built for phones.

- **Guide for the two of you:** [guides/ORGANIZER.md](guides/ORGANIZER.md)
- **Setting it up on Cloudflare (private staging first):** [guides/DEPLOY.md](guides/DEPLOY.md)
- **Design handoff (art, prototypes, brief):** [developer-assets/](developer-assets/)
- **Public demo on GitHub Pages:** https://jihadaries.github.io/JoY-engagement-/ (see below)

## Privacy rules for this repository

This repository is **public**. Real guest names, phone numbers, exports, organizer emails and keys
never go into it. They live only in Cloudflare (database and secrets). The guest list is never
part of the page's code. Each link sees only its own invitation, the site is `noindex`, and
the social preview is generic. Test data in `scripts/seed-dev.mjs` and the tests is fictional.

## How it works

| Part | Where |
| --- | --- |
| Guest page (`/invite/<token>`) | `invite.html`, `src/invite/` (story engine `scroll.ts`, RSVP `rsvp.ts`, copy `i18n.ts`) |
| Organizer view (`/admin/`) | `admin/index.html`, `src/admin/` |
| API (Cloudflare Pages Functions) | `functions/api/` (`invite`, `rsvp`, `admin/*`), helpers in `src/server/` |
| Validation shared by page and server | `src/shared/` |
| Database (Cloudflare D1) | `migrations/` |

- Links are 128-bit random tokens. The database stores a hash for lookups and an encrypted copy
  so the organizer view can show the link again.
- `/admin` and `/api/admin` sit behind Cloudflare Access. The API also verifies the Access token and
  the email list itself.
- Replies use version checks, so a stale tab can't silently overwrite a newer reply, and request IDs, so a
  retried submit isn't stored twice.

## Development

Requires Node 22.

```sh
npm ci
cp .dev.vars.example .dev.vars      # then put a generated key in TOKEN_KEY
npm run db:migrate:local
npm run db:seed:local                # fictional guests only
npm run build
npm run pages:dev                    # http://localhost:8788
```

Seeded test links:

- `/invite/demoNourArabic00000001` (Arabic)
- `/invite/demoAlexEnglish0000001` (English)
- `/invite/demoSaraHousehold00001` and `/invite/demoOmarHousehold00001` (same household)

The organizer view at `/admin/` works on localhost without signing in.

`npm run assets` regenerates the optimised images in `src/assets/gen/` from `developer-assets/`.

## GitHub Pages demo (`docs/`)

`docs/` holds a static demo of the real guest page, for trying it on phones before Cloudflare is
set up. It is the same story, design and reply form, built from the same code with `npm run build:pages`.
The differences:

- The server is swapped for `src/invite/demo-api.ts`.
- Only fictional sample guests: `?guest=demo-ar` (نور) and `?guest=demo-en` (Alex).
- The event details, including the venue and map link, are set in `demo-api.ts`. The live site
  reads them from the organizer view instead.
- Replies are saved in the visitor's browser only and sent nowhere.
- There's no organizer view, and a "private prototype" badge and note are shown.

`docs/` is generated: don't edit it by hand. Rebuild it and commit after changing the guest page.

To compare a new version with the current demo before replacing it, `npm run build:preview` builds
it into `docs/preview/`, served at https://jihadaries.github.io/JoY-engagement-/preview/ next to the
current one. Once the couple approves it, `npm run build:pages` rebuilds the main demo from the
new code and removes the preview.
GitHub Pages is public, so never put real guest data in the demo.

## Tests

```sh
npm run typecheck
npm test            # unit tests: validation, CSV, duplicate names, exports, tokens
npm run e2e         # browser tests: a throwaway local server and database, plus the Pages demo
```

If Playwright's own Chromium isn't installed, point it at another copy with
`PW_CHROMIUM_PATH=/path/to/chromium npm run e2e`.

The browser tests run in Chromium. **Before sending, also check on a real iPhone (Safari)** and an
Android phone: open a test link, scroll the whole story, reply, edit the reply and switch language.

## Copy

All guest-page wording comes from the brief, or was added during the build and approved by the
couple on 18 December 2026. That includes the WhatsApp message in `src/admin/exports.ts`.
The text lives in `src/invite/i18n.ts`. New strings need their review before launch.
On 18 December 2026 the couple rewrote the story lines for Jihad and Yasser, the invitation line,
the tagline's English and the reply wording ("confirm"); those are their own words.
