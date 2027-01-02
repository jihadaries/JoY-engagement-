# Organizer guide

Everything happens in your Google Sheet (setup: [SETUP.md](SETUP.md)). Nothing in it sends
anything to guests. You send every link yourselves on WhatsApp.

In the **Guests** tab you fill in the **green** columns. The **grey** columns are filled by the
invitation and are rewritten each time, so don't type in them (the sheet warns you if you try).
Hover over a column's title for a short explanation.

**On a phone:** everything below works in the Google Sheets app, except the **Invitation** menu,
which only appears on a computer. You don't need it: links are created as you type, and the
**New link** checkbox replaces a link. The menu does the same things on a computer.

## Adding guests

Each **person** gets their own link: one row per person. Household members can each have their
own invitation, and one person can also reply for others in their household (see *Households*).

| Column | What to type |
| --- | --- |
| **Name** | The name as it should appear on their invitation. Required. |
| **Language** | **Arabic** or **English**. Empty means Arabic. |
| **Phone** | Optional, for the WhatsApp button. Egyptian mobiles as `01xxxxxxxxx` get the country code automatically. |
| **Side** | **Jihad**, **Yasser** or **Both**. Optional, for your own lists. |
| **Household** | Optional. Guests with exactly the same Household see each other's names when they reply (see *Households*). The label itself is never shown. |
| **Notes** | Optional, private. Guests never see them. |
| **New link** | A checkbox. Tick it only to replace a guest's link (see *Changing a link*). |
| **Sent** | Filled in by the Send page when you send a guest their invitation. You can also type in it, or clear it. |

You can paste many rows at once, for example from another sheet. Adding, sorting and filtering
rows is fine. Keep each guest on a single row.

As soon as you type a guest's name, their **Link**, **Guest ID** and **WhatsApp** button fill in,
usually within a few seconds. Guests who already have a link keep it. On a computer,
**Invitation → Create links for new guests** does the same for any guest still without a link.

## Sending links

**The Send page** is the easiest way on a phone. Its address is in the **Settings** tab, in the
**Send page** row. Open it once, then in Safari choose **Share → Add to Home Screen** to keep it
one tap away.

- It lists every guest who has a link, with a green **Send** button. One tap opens WhatsApp with
  the message ready, and marks the guest as sent. The **Sent** column fills in with the time, and
  the Summary counts **Invitations sent**. **Undo** clears the mark.
- **Not sent** (the first view) shows who's left. **All** shows everyone, **No reply yet** shows
  who hasn't answered, and **Replied** shows who has answered from their own link, attending or
  declined. Each button shows how many it holds. **Jihad / Yasser / Both** and the search box
  narrow the list.
- **Dashboard** (the second tab at the top) shows the numbers at a glance: how many people are
  coming, the guests split into attending, with a relative, declined and no reply yet, how many
  invitations are sent, replies per day, and the latest replies. Tap a bar for its numbers, or
  **Show as a table** under the chart.
- Pull down to reload it and see the latest replies.
- The first time, your iPhone may ask whether to open WhatsApp.

Keep the Send page's address to yourselves: anyone who has it sees the guest list and can send
the invitations. To replace it, clear the cell with the address. A new one appears within a few
seconds and the old one stops working.

In the sheet itself:

- **WhatsApp → Send** opens WhatsApp with a short message and the guest's personal link.
  With a phone number it opens a chat with that person. Check the message, then send it.
  On a phone, the Sheets app asks first (**Open link**), which is why the Send page exists.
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
people a guest types in are numbered after it: G001-2, G001-3… Someone picked from the household
list keeps their own Guest ID.

## Replies

Replies appear in the sheet within seconds.

| Status | Meaning |
| --- | --- |
| No link yet | Usually fills in within seconds. If not, edit any cell of the row again, or use **Invitation → Create links for new guests** on a computer. |
| Waiting | Link created, no reply yet. |
| Attending | **People coming** shows how many. **Who's coming** lists them. "(not coming themselves)" marks a guest who replied for others but isn't coming. |
| Declined | Nobody from this invitation is coming. |
| With (name) | A relative included this guest in their reply. They're counted in that reply, not as waiting. |

- The **Words** column on each guest's row, and the **Attending** tab (one row per person coming),
  show each person's surprise word.
- The **Words** tab is the list of surprise words: Guest ID, name, household, word, RSVP status and
  when it came in. To download it, open the tab and choose **File → Download → Comma-separated
  values (.csv)**.
- The **Summary** tab has the counts. **People coming** is the number of seats to plan for.
  **Invitations sent** counts the guests with something in the **Sent** column.
- The **Log** tab lists when each reply came in or changed.

Guests can change their reply at any time, including after 15 January. The reply-by date is a
request shown to guests, not a lock.

**A reply received by phone:** open that guest's **Link** yourself and reply for them.

**Clearing a reply:** delete the guest's **Reply data** cell. The lists update on their own
(on a computer, **Invitation → Refresh lists** does it at once). That column is hidden: click the small arrows between the column titles where it was hidden to show it.

### Possibly counted twice

If a guest types in someone who also has their own invitation, or two guests type the same name,
the **Check** column says so. Nothing is merged automatically. If it's the same person, ask one of
them to update their reply. People picked from the household list are never flagged: they're
matched by Guest ID, not by name.

## Households

Guests whose **Household** cells say exactly the same thing (capitals and spaces at the ends don't
matter) are one household. When one of them replies "attending", the names of the others with a link
appear as buttons under "From your household, choose who is coming with you". One tap includes that
person, with their own surprise word, and a second tap takes them out. **Add another person** is
still there for anyone not on the list.

- **Only their own household.** A guest sees the names in their own household and nothing else:
  not the household's label, no phone numbers or notes, no one from any other household. Keep the
  column tidy, since a typo puts someone in the wrong household and shows them the wrong names.
  A guest alone in their household, or with an empty cell, sees no buttons.
- **Someone who replied themselves** shows as "Already replied" and can't be tapped. Only they can
  answer for themselves.
- **Someone a relative included** shows as "With (name)" to the rest of the household, so two
  relatives can't both count them. Their own link tells them who included them.
- **Their own answer wins.** If someone a relative included replies from their own link, their
  answer replaces the relative's for them: they're taken out of the relative's reply, and the
  **Log** says so. If that leaves the relative's reply with nobody coming, the **Check** column says
  so.
- **Counted once.** In the **Attending** tab, someone picked from the list has their own Guest ID,
  so each person is one row and one seat.

## Changing a link

- **New link** (for a link sent to the wrong person, or forwarded): tick the guest's **New link**
  checkbox. There's no confirmation: the tick is the action. The old link stops working at once,
  the reply is kept, and the box unticks itself when the new link is ready. Remember to send the
  new link. On a computer you can also select the rows and use **Invitation → New link for
  selected guests**, which asks first.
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
| **Invitation address** | The guest page's address, `https://jihadaries.github.io/JoY-engagement-invitation/`. Don't change it unless the site moves: every link and WhatsApp message follows it. |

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
