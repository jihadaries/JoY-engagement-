# Updating the Sheet's script automatically

Once this is set up, every change to `apps-script/` that is merged into `main` updates your
Google Sheet's script and deploys it as a new version of the web app, within a minute or two.
The web app address stays the same, so guests' links keep working. You no longer paste
`Code.gs` by hand.

It runs as a GitHub Action, [`.github/workflows/deploy-sheet-script.yml`](../.github/workflows/deploy-sheet-script.yml),
using clasp, Google's tool for Apps Script. Until the two secrets below are saved, it does
nothing.

**What stays manual:** when a change adds a column or a tab, choose
**Invitation → Set up the sheet** once afterwards. The pull request says so when it's needed.

## Before you start

- About 10 minutes on a **computer** (not a phone).
- **Node.js** installed: download the LTS version from https://nodejs.org and install it with
  the default options.
- Signed in to Google with the account that owns the Sheet.

## 1. Turn on the Apps Script API

1. Open https://script.google.com/home/usersettings.
2. Turn **Google Apps Script API** **On**.

## 2. Copy the script's ID

1. Open the Sheet, then **Extensions → Apps Script**.
2. Click **Project Settings** (the gear on the left).
3. Under **IDs**, next to **Script ID**, click **Copy**. Keep it for step 4.

## 3. Sign in clasp to Google

1. Open a terminal:
   - **Windows:** press Start, type `cmd`, press Enter.
   - **Mac:** open **Terminal** from Applications → Utilities.
2. Type this and press Enter:

   ```
   npx @google/clasp@3.4.1 login
   ```

   If it asks to install the package, type `y` and press Enter.
3. A browser window opens. Choose your Google account and click **Allow**. The terminal then says
   you're logged in.
4. Open the file it created:
   - **Windows:** type `notepad %USERPROFILE%\.clasprc.json` and press Enter.
   - **Mac:** type `open -e ~/.clasprc.json` and press Enter.
5. Select all of it and copy it, for step 4.

## 4. Save the two secrets in GitHub

1. Open https://github.com/jihadaries/JoY-engagement-invitation/settings/secrets/actions.
2. Click **New repository secret**. Name: `CLASPRC_JSON`. Secret: paste the whole file from
   step 3. Click **Add secret**.
3. Click **New repository secret** again. Name: `SCRIPT_ID`. Secret: paste the Script ID from
   step 2. Click **Add secret**.

Don't paste either of them anywhere else, including a chat.

## 5. Tidy up your computer

Back in the terminal, type this and press Enter:

```
npx @google/clasp@3.4.1 logout
```

This deletes the copy of the sign-in on your computer. GitHub's copy keeps working.

## 6. Try it

1. Open https://github.com/jihadaries/JoY-engagement-invitation/actions/workflows/deploy-sheet-script.yml.
2. Click **Run workflow**, then the green **Run workflow** button.
3. After a minute, the run should show a green tick.
4. In Apps Script, **Deploy → Manage deployments** now shows a new version described
   "From" followed by a short code.

If it fails, open the run and the red step. Two usual causes:

- **"User has not enabled the Apps Script API"**: step 1 isn't done, or was done with another
  Google account.
- **A sign-in error** (`invalid_grant` or similar): save `CLASPRC_JSON` again from a fresh
  `login` (step 3).

## Security

The `CLASPRC_JSON` secret is a long-lived sign-in to your Google account for clasp. It can
change your Apps Script projects, see the names and details of your Drive files, and manage any
Google Cloud projects you have.

- GitHub keeps it encrypted and never shows it again, not even to you. It isn't given to pull
  requests from other people's copies of the repository, and this workflow runs only on `main`.
- Anyone who can push to this repository could read it. Keep it to the people who have access
  now.
- **To cancel it at any time:** open https://myaccount.google.com/connections, choose the
  **clasp** entry, and remove its access. Then delete the secret in GitHub. You can set it up
  again later from step 3.
