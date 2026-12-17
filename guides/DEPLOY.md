# Deploying (private staging first)

Everything here uses a free Cloudflare account. The site is served at
`https://jy-engagement.pages.dev` (or whatever project name you choose).

**This repository is public.** Never commit guest names, phone numbers, exports,
admin emails or keys. Every secret below is entered in Cloudflare only.

Nothing in these steps sends invitations or imports the real guest list.

## 1. Create the database

```sh
npm ci
npx wrangler login
npx wrangler d1 create jy-invitations
```

Copy the printed `database_id` into `wrangler.toml`. The id is not a secret, so commit it.
Then create the tables:

```sh
npx wrangler d1 migrations apply jy-invitations --remote
```

## 2. Create the Pages project

In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**:

- Repository: `jihadaries/JoY-engagement-`
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`

The D1 binding comes from `wrangler.toml`. Node 22 is pinned in `.nvmrc`.

## 3. Set the secrets

Set each value as an **encrypted secret** for both Production and Preview, either in
**Settings → Variables and Secrets** or with
`npx wrangler pages secret put NAME --project-name jy-engagement`:

| Name | Value |
| --- | --- |
| `TOKEN_KEY` | 32 random bytes, base64. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Keep a copy in a password manager. If it is lost or changed, old links still open for guests but can't be shown in the organizer view (you'd issue new ones). |
| `ADMIN_EMAILS` | The two organizer emails, comma-separated. |
| `ACCESS_TEAM_DOMAIN` | Your Zero Trust team domain, e.g. `yourteam.cloudflareaccess.com`. |
| `ACCESS_AUD` | The Access application's *Application Audience (AUD) tag* (step 4). |

Never set `DEV_ADMIN_EMAIL` in Cloudflare. It is for local development only, and it is
ignored on any host other than localhost.

## 4. Protect it with Cloudflare Access

Go to **Zero Trust → Access → Applications → Add → Self-hosted** (the free plan covers up to 50 users):

- **While staging:** protect the whole site, `jy-engagement.pages.dev/*`, and
  `*.jy-engagement.pages.dev/*` for preview deployments. Then only the two of you can open
  anything, guest links included.
- **Policy:** Allow, with *Emails* set to the two organizer addresses. Login method: one-time PIN
  (email code), or Google.
- Copy the application's AUD tag into `ACCESS_AUD`.

In the Pages project, also turn on **Settings → General → Access policy** for preview deployments.

The organizer API checks the Access token and the email list again on every request, so a
mistaken Access rule on its own doesn't expose guest data.

## 5. Check staging

1. Open `https://jy-engagement.pages.dev/admin/`, sign in, and add one or two **test** guests.
2. Copy a test link, open it on an iPhone (Safari) and an Android phone, and reply.
3. Check the reply, the duplicate flags and the exports in the organizer view.
4. Remove the test guests with **More… → Revoke**, or use *Delete all guest data*.

## 6. Go live (only with the couple's approval)

1. Edit the Access application so it covers only these paths:
   - `jy-engagement.pages.dev/admin*`
   - `jy-engagement.pages.dev/api/admin*`

   Keep the preview-deployment rule. Guest pages and `/api/invite` / `/api/rsvp` become reachable
   by anyone holding a personal link.
2. Import the real guest list in the organizer view (CSV dry run first), then send the links
   by WhatsApp yourselves.

## Updating

Pushing to `main` deploys. Other branches get a preview URL, which stays behind Access.
New database migrations must be applied with
`npx wrangler d1 migrations apply jy-invitations --remote` **before** merging the code that needs them.

## Backups

From the organizer view, use **Export → Excel** for a snapshot. D1 Time Travel also keeps
recent point-in-time history (7 days on the free plan; see `npx wrangler d1 time-travel`).

## Deleting the data afterwards

Use **Delete all guest data** in the organizer view (download a final export first). It removes
every invitation, reply and word. Event details are kept. To remove everything, delete the D1 database
and the Pages project in the dashboard.
