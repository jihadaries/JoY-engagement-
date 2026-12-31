# Jihad & Yasser — engagement invitation

The engagement (خطوبة) invitation site: personal links, a scroll-driven botanical story, the
event details and an RSVP with a surprise word for each person. The guest list and the replies live in the
couple's own Google Sheet.

Arabic first, with English as an equal alternative. Built for phones.

- **Guide for the two of you:** [guides/ORGANIZER.md](guides/ORGANIZER.md)
- **Setting up the Google Sheet:** [guides/SETUP.md](guides/SETUP.md)
- **Design handoff (art, prototypes, brief):** [developer-assets/](developer-assets/)
- **The invitation:** https://jihadaries.github.io/JoY-engagement-invitation/ (each guest's link adds their code after `#`)
- **Public demo on GitHub Pages:** https://jihadaries.github.io/JoY-engagement-invitation/demo/ (see below)

## Privacy rules for this repository

This repository is **public**. Real guest names, phone numbers, sheet exports and organizer emails
never go into it. They live only in the couple's private Google Sheet. The guest list is never
part of the page's code. Each link sees only its own invitation, the site is `noindex`, and
the social preview is generic. Test data in the tests and `scripts/sheet-mock.mjs` is fictional.

## How it works

| Part | Where |
| --- | --- |
| Guest page (`/JoY-engagement-invitation/#<code>`) | `invite.html`, `src/invite/` (story engine `scroll.ts`, RSVP `rsvp.ts`, copy `i18n.ts`), built into the top of `docs/` |
| The Google Sheet's script | `src/sheet/` (logic in `core.ts`, sheet access in `main.ts`), built into `apps-script/Code.gs` |
| Validation shared by page and sheet | `src/shared/` |

- GitHub Pages serves the guest page. It talks to the sheet's script, deployed as an Apps Script
  web app (its address is in `live.config.json`). The organizer view is the sheet itself.
- Link codes are 132-bit random codes after `#` in the link. Browsers never send that part to
  GitHub. The page sends it only in the body of its requests to the script.
- The page's content security policy lets it load only its own files and talk only to Google's
  script servers.
- Replies use version checks, so a stale tab can't silently overwrite a newer reply, and request IDs, so a
  retried submit isn't stored twice. A lock keeps two replies from writing at once.
- Anything a guest types is written into the sheet as plain text, never as a formula.

## Development

Requires Node 22.

```sh
npm ci
npm run sheet:local    # the guest page with a stand-in Google Sheet, at http://127.0.0.1:8789
```

`sheet:local` runs the real `apps-script/Code.gs` against an in-memory sheet of fictional guests
(`scripts/fake-apps-script.mjs`). Test links:

- `/invite/#demoNourArabic00000001` (Arabic)
- `/invite/#demoAlexEnglish0000001` (English)
- `/invite/#demoSaraHousehold00001` and `/invite/#demoOmarHousehold00001` (same household)

Builds:

- `npm run build:sheet` regenerates `apps-script/Code.gs` after a change in `src/sheet/` or `src/shared/`.
  Commit it. Once merged, `.github/workflows/deploy-sheet-script.yml` updates and deploys the sheet's
  script ([AUTO-DEPLOY.md](guides/AUTO-DEPLOY.md)); without its secrets, paste it into the sheet by hand
  ([SETUP.md](guides/SETUP.md#updating-the-script-later)).
- `npm run build:live` builds the live guest page into the top of `docs/`, using `sheetApi` from `live.config.json`.
  It leaves `docs/demo/` and `docs/preview/` alone.
- `npm run assets` regenerates the optimised images in `src/assets/gen/` from `developer-assets/`.

## GitHub Pages demo (`docs/demo/`)

`docs/` holds a static demo of the real guest page, for trying it on phones without the sheet. It is the same story, design and reply form, built from the same code with `npm run build:pages`.
The differences:

- The Google Sheet is swapped for `src/invite/demo-api.ts`.
- Only fictional sample guests: `?guest=demo-ar` (نور) and `?guest=demo-en` (Alex).
- The event details, including the venue and map link, are set in `demo-api.ts`. The live site
  reads them from the sheet's Settings tab instead.
- Replies are saved in the visitor's browser only and sent nowhere.
- A "private prototype" badge and note are shown.

`docs/` is generated: don't edit it by hand. Rebuild it and commit after changing the guest page.
Rebuilding the demo leaves the live page at the top of `docs/` alone.

To compare a new version with the current demo before replacing it, `npm run build:preview` builds
it into `docs/preview/`, served at https://jihadaries.github.io/JoY-engagement-invitation/preview/ next to the
current one. Once the couple approves it, `npm run build:pages` rebuilds the main demo from the
new code and removes the preview.
GitHub Pages is public, so never put real guest data in the demo.

## Tests

```sh
npm run typecheck
npm test            # unit tests: validation, duplicate names, the sheet's logic, and Code.gs on a stand-in sheet
npm run e2e         # browser tests: the live page with a stand-in sheet, plus the Pages demo
```

If Playwright's own Chromium isn't installed, point it at another copy with
`PW_CHROMIUM_PATH=/path/to/chromium npm run e2e`.

The browser tests run in Chromium. **Before sending, also check on a real iPhone (Safari)** and an
Android phone: open a test link, scroll the whole story, reply, edit the reply and switch language.

## Copy

All guest-page wording comes from the brief, or was added during the build and approved by the
couple on 18 December 2026. The WhatsApp message in `src/shared/whatsapp.ts` is the couple's
own wording of 31 December 2026, with New Year wishes (links go out from 7 January).
The text lives in `src/invite/i18n.ts`. New strings need their review before launch.
On 18 December 2026 the couple rewrote the story lines for Jihad and Yasser, the invitation line,
the tagline's English and the reply wording ("confirm"); those are their own words.
On 27 December 2026 they replaced the two word questions with one surprise word starting with
«ج» or «ي», with its Arabic wording and messages. On 30 December 2026 they approved the English
version: English guests choose a word starting with J or Y.
