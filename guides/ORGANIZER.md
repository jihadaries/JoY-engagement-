# Organizer guide

Everything happens in your Google Sheet (setup: [SETUP.md](SETUP.md)). Nothing in it sends
anything to guests. You send every link yourselves on WhatsApp.

In the **Guests** tab you fill in the **green** columns. The **grey** columns are filled by the
invitation and are rewritten each time, so don't type in them (the sheet warns you if you try).
Hover over a column's title for a short explanation.

## Adding guests

Each **person** gets their own link: one row per person. Household members can each have their
own invitation, and one person can also reply for others in their household.

| Column | What to type |
| --- | --- |
| **Name** | The name as it should appear on their invitation. Required. |
| **Language** | **Arabic** or **English**. Empty means Arabic. |
| **Phone** | Optional, for the WhatsApp button. Egyptian mobiles as `01xxxxxxxxx` get the country code automatically. |
| **Side** | **Jihad**, **Yasser** or **Both**. Optional, for your own lists. |
| **Household** | Optional, for your own grouping. Guests never see it. |
| **Notes** | Optional, private. Guests never see them. |

You can paste many rows at once, for example from another sheet. Adding, sorting and filtering
rows is fine. Keep each guest on a single row.

Then choose **Invitation → Create links for new guests**. Every guest with a name and no link
gets one. Guests who already have a link keep it.

## Sending links

- **WhatsApp → Send** opens WhatsApp with a short message and the guest's personal link.
  With a phone number it opens a chat with that person. Check the message, then send it.
- **Link** is the link on its own, if you'd rather copy it into your own message.

Each link is private to that guest. Anyone with the link can see that guest's invitation and change
their reply, so send it only to them.

## The surprise word

Each person coming can give one word. Guests see why only on the day.

- Guests whose invitation is in **Arabic** are asked for an Arabic word starting with «ج» or «ي».
- Guests whose invitation is in **English** are asked for an English word starting with **J** or **Y**.

Either kind is accepted from anyone, so a guest who switches language never loses their word. The
**Words** tab can therefore hold both Arabic and English words.

The page and the sheet both check the word: one word, letters only (Arabic diacritics are fine),
at most 20 letters. A word is optional, so a guest who can't think of one can still reply. Every
person a guest adds gets their own word.

Each guest has a **Guest ID** (G001, G002…), given with their first link and never changed. The
people a guest adds are numbered after it: G001-2, G001-3…

## Replies

Replies appear in the sheet within seconds.

| Status | Meaning |
| --- | --- |
| No link yet | Use **Invitation → Create links for new guests**. |
| Waiting | Link created, no reply yet. |
| Attending | **People coming** shows how many. **Who's coming** lists them. "(not coming themselves)" marks a guest who replied for others but isn't coming. |
| Declined | Nobody from this invitation is coming. |

- The **Words** column on each guest's row, and the **Attending** tab (one row per person coming),
  show each person's surprise word.
- The **Words** tab is the list of surprise words: Guest ID, name, household, word, RSVP status and
  when it came in. To download it, open the tab and choose **File → Download → Comma-separated
  values (.csv)**.
- The **Summary** tab has the counts. **People coming** is the number of seats to plan for.
- The **Log** tab lists when each reply came in or changed.

Guests can change their reply at any time, including after 15 January. The reply-by date is a
request shown to guests, not a lock.

**A reply received by phone:** open that guest's **Link** yourself and reply for them.

**Clearing a reply:** delete the guest's **Reply data** cell, then choose **Invitation → Refresh
lists**. That column is hidden: click the small arrows between the column titles where it was hidden to show it.

### Possibly counted twice

If a guest adds someone who also has their own invitation, or two guests add the same name, the
**Check** column says so. Nothing is merged automatically. If it's the same person, ask one of them
to update their reply.

## Changing a link

- **New link** (for a link sent to the wrong person, or forwarded): select the guest's row(s), then
  choose **Invitation → New link for selected guests**. The old link stops working at once. The
  reply is kept. Remember to send the new link.
- **Stopping a link:** delete the guest's **Name**. Their link stops working, and their row stays
  for your records. Type the name again to bring the same link back.

## Event details

The **Settings** tab holds what guests see. Changes show up for guests the next time they open
their link.

| Setting | Notes |
| --- | --- |
| **Start time** | For example `15:00` or `3:00 PM`, Cairo time. |
| **Time is final** | Unticked, guests see the time as *provisional*. |
| **Venue (Arabic)** / **Venue (English)** | The first comma starts a second line for guests. |
| **Venue is final** | Unticked, guests see *to be confirmed*, and no venue or map link. |
| **Map link** | A Google Maps link. Leave out anything after `?` (for example `?g_st=ic`). |
| **Reply by** | For example `2027-01-15`. |
| **Invitation address** | The guest page's address. Don't change it unless the site moves. |

If a setting can't be read, the menu commands tell you which one, and guests see the value from
setup meanwhile (for example 3:00 PM and 15 January).

**Add to calendar** (shown to guests after they say yes) uses these details: a 3-hour entry
starting at the start time (Cairo time), with the venue and map link once the venue is final, and a
reminder the day before. If you change the time later, guests who add it again get the same entry
updated, not a second one.

The public GitHub Pages demo has its own copy of the event details in `src/invite/demo-api.ts`,
so update that too if the venue changes.

## Keeping it private

- Share the sheet only between the two of you. Don't use "Anyone with the link".
- Don't download the sheet into this repository, which is public.
- Anyone who can edit the sheet can see every reply and link. Be careful with copies and exports.

## After the event

Data deletion is up to you. When you're done, download a copy if you want one
(**File → Download → Microsoft Excel**) and keep it somewhere private. Then delete the
spreadsheet in Google Drive and empty Drive's trash. The script goes with it, and every link stops
working.
