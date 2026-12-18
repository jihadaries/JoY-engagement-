# Organizer guide

Go to `/admin/` and sign in with one of the two organizer emails. Nothing in this view sends
anything to guests. You send every link yourselves through WhatsApp.

## Adding guests

Each **person** gets their own link. Household members can each have their own invitation.
Optionally, one person can also reply for others in their household.

- **Add guest**: name, language (Arabic or English), side (Jihad, Yasser or both), and optionally
  household, phone and notes.
- **Import CSV**: use **Download template**, fill it in (one row per person), choose the file and
  check the preview. Rows with problems are listed with the row number, and nothing is imported
  until every row is valid. Rows that look like existing guests are marked so you can check them.

Phone numbers are optional. Egyptian mobiles written as `01xxxxxxxxx` get the country code
automatically. With a phone number, the WhatsApp button opens a chat with that person.

## Sending links

- **WhatsApp** opens WhatsApp with a short message and the guest's personal link.
  Check it, then send it.
- **Copy link** copies the link only.
- **Export → WhatsApp links CSV** gives every name, phone, link and message in one sheet.

Each link is private to that guest. Anyone with the link can see that guest's
invitation and change their reply, so send it only to them.

## Replies

| Status | Meaning |
| --- | --- |
| Pending | Not answered yet. |
| Attending · N | N people are coming. The main guest may not be one of them ("Main guest not attending"). |
| Declined | Nobody from this invitation is coming. |
| Revoked | The link no longer works. |

**People coming** at the top is the number of meals to expect. It counts only people marked as
coming, on active invitations.

Guests can change their reply at any time, including after 15 January.
The reply-by date is a request shown to guests, not a lock.

To record or correct a reply received by phone, use **Edit reply** (or **Add reply**).
Changes are logged with your email. **Clear reply** sets the guest back to Pending.

### Possibly counted twice

If a guest adds someone who also has their own invitation, or two guests add the same name, the
yellow panel lists them. Nothing is merged automatically. If it's the same person, edit one of the
replies to remove them.

## Changing a link

Use **More…**:

- **Revoke link**: the link stops working, and you can restore it later.
- **Issue new link**: creates a new link and stops the old one immediately. The reply is
  kept. Remember to send the new link.

## Event details

Use **Event details** to set the start time, venue (Arabic and English), map link and reply-by date.
Guests see the time as *provisional* and the venue as *to be confirmed* until you tick
**final**. The map link appears only with a final venue. Changes show up for guests right away.
In the venue, the first comma starts a second line for guests: enter
`قاعة ماجيك، دار ضباط المهندسين بحلوان` and `Magic Hall, Engineers Officers' Club, Helwan`.
The 3:00 PM start time was confirmed on 18 December 2026, so it is already marked final.

The live site reads the venue only from here, in the private database. The public GitHub Pages
demo has its own copy in `src/invite/demo-api.ts`, so update both if the venue changes.
For a Google Maps link, paste it without anything after `?`
(for example, `?g_st=ic` is only a sharing tag).

**Add to calendar** on the guest page uses these details: a 3-hour entry starting at the
start time (Cairo time), with the venue and map link once the venue is final, and a reminder the
day before. If you change the time later, guests who add it again get the same entry updated,
not a second one.

## Exports

- **Excel**: one file with an *Attendees* sheet (one row per person coming, with both words) and an
  *All invitations* sheet (every guest, with status and headcount).
- **Attendees CSV**: same as the Excel sheet.
- **All invitations CSV**: every guest, including declined and pending.
- **WhatsApp links CSV**: see above.

Exports contain personal data. Keep them private and don't upload them to this repository.

## After the event

**Delete all guest data** (at the bottom) permanently removes every invitation, reply and word.
Download a final export first. All links stop working.
