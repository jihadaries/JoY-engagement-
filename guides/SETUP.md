# Setting it up: the Google Sheet

The invitation has two parts:

- **The guest page** is served by GitHub Pages at `https://jihadaries.github.io/JoY-engagement-invitation/`.
  It holds no guest data. Each guest's link ends with a private code after `#`, for example
  `…/JoY-engagement-invitation/#Xy3…`. The page sends that code only to your Google Sheet, which answers with that
  one guest's invitation.
- **Your Google Sheet** is the guest list and collects the replies. A small script inside it
  (`apps-script/Code.gs` in this repository) answers the guest page and adds an **Invitation** menu.
  The sheet stays private to the two of you. Guests never see it.

Nothing is sent to guests automatically. You send each link yourselves on WhatsApp.

Setup takes about 10 minutes. Use the Google account that should own the guest list.

## 1. Create the sheet

1. Go to [sheets.new](https://sheets.new) to create a blank spreadsheet.
2. Name it, for example *Engagement guests*.
3. Use **Share** to add the other one of you as an **Editor**.
   Don't share it with anyone else, and don't use "Anyone with the link".

## 2. Add the script

1. In the sheet, choose **Extensions → Apps Script**. A new tab opens with a file called `Code.gs`.
2. Delete everything in that file.
3. Open [apps-script/Code.gs](https://raw.githubusercontent.com/jihadaries/JoY-engagement-invitation/main/apps-script/Code.gs),
   select all of it, copy it, and paste it into the editor.
4. Click **Save** (the disk icon). You can name the project *Invitation*.

## 3. Set up the tabs

1. Go back to the sheet's tab and reload the page. After a few seconds an **Invitation** menu
   appears next to **Help**.
2. Choose **Invitation → Set up the sheet**.
3. Google asks you to authorize the script. Choose your account. Google then shows
   *"Google hasn't verified this app"*, because the script is your own and not published.
   Choose **Advanced → Go to Invitation (unsafe)**, then **Allow**.
   The script can only see this one spreadsheet.
4. Run **Invitation → Set up the sheet** again if it didn't finish the first time.

You now have these tabs:

| Tab | What it's for |
| --- | --- |
| **Guests** | Your guest list. You fill in the green columns, and the grey ones fill themselves. |
| **Attending** | One row per person coming, with their surprise word. |
| **Words** | The surprise words, ready to download as CSV. |
| **Summary** | The counts: replies, people coming, declined, waiting. |
| **Settings** | The time, venue, map link and reply-by date guests see. |
| **Log** | When each reply came in or changed. |

Running **Set up the sheet** again is safe. It only adds what is missing and never deletes anything.

## 4. Publish the script for the guest page

1. In the Apps Script tab, click **Deploy → New deployment**.
2. Click the gear next to *Select type* and choose **Web app**.
3. Set:
   - **Description:** `Invitation`
   - **Execute as:** **Me**
   - **Who has access:** **Anyone**
4. Click **Deploy** (authorize again if asked) and copy the **Web app URL**.
   It looks like `https://script.google.com/macros/s/…/exec`.

"Anyone" means anyone can *ask* the script for an invitation, and only with a valid link code.
It does not open the sheet to anyone: the script answers only with that one guest's invitation.

## 5. Connect the guest page

Send the Web app URL to your developer. If you are the developer, put it in `live.config.json`:

```json
{ "sheetApi": "https://script.google.com/macros/s/…/exec", "siteUrl": "https://jihadaries.github.io/JoY-engagement-invitation/" }
```

Then run `npm run build:live` and commit `docs/`. GitHub Pages publishes it within a few
minutes. The URL is not secret, but it is only useful with a guest's link code.

## 6. Try it before sending

1. In **Guests**, add yourself as a guest: type your name in **Name**. Your link appears within a
   few seconds.
2. Open your **Link** on your phone. Open the envelope, scroll the story and reply.
3. Check that **Status**, **Who's coming**, **Words** and the **Attending**, **Words** and **Summary**
   tabs show your reply.
4. Try it on an iPhone (Safari) and an Android phone, in both languages.
5. Delete your test row (or keep yourselves as guests).

Then follow [ORGANIZER.md](ORGANIZER.md) to add everyone and send the links.

## Updating the script later

**Automatically:** set it up once with [AUTO-DEPLOY.md](AUTO-DEPLOY.md). Every change merged into
`main` then updates and deploys the script by itself; only step 3 below is still yours, when a change
adds columns or tabs.

**By hand,** when the script in this repository changes:

1. Open **Extensions → Apps Script**, replace all of `Code.gs` with the new version and **Save**.
2. Click **Deploy → Manage deployments**, select the *Invitation* deployment, click the pencil,
   set **Version** to **New version**, and click **Deploy**.

The Web app URL stays the same, so the guest page and all the links keep working.
If you skip step 2, the guest page keeps using the old version.

3. Choose **Invitation → Set up the sheet** again, then **Invitation → Create links for new guests**.
   This adds any new columns and tabs, and gives every guest their ID. Nothing is deleted, and no
   one's link changes.

These steps need a computer: the Sheets app on a phone has no **Extensions** menu. Day-to-day
work (adding guests, sending links, reading replies) works on a phone, see
[ORGANIZER.md](ORGANIZER.md).

## Good to know

- **Speed:** the first visit after a quiet spell can take 2–4 seconds while Google starts the
  script. The page shows its loading state meanwhile.
- **Limits:** Google's free limits are far above what about 100 guests need.
- **Turning it off:** **Deploy → Manage deployments → Archive** stops every link from working
  at once. A new deployment gets a new URL, so the page would need rebuilding.
- **Logs:** the script logs only errors (in Apps Script's *Executions*), never names, replies or
  link codes.
- **After the event:** see *After the event* in [ORGANIZER.md](ORGANIZER.md).
