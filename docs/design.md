# VIYA POS: design

## Why
VIYA's cafeteria and market sells food, drinks and market items for cash. Two shifts share one
drawer. When a shift starts or ends, the counted cash must match the system, or the gap must be
visible with a name and a time beside it.

## Decisions (made with the client)
- Runs online on a server. Selling needs internet.
- Cashiers count **blind**: the expected amount is shown only after the count is submitted.
- Currency is the Iraqi dinar. All amounts are whole multiples of 250, the smallest note.
- Arabic (right to left) and English.
- Both shifts use the same accounts. One super admin role sees everything.

## Approaches considered
| Approach | Trade-off |
|---|---|
| **Node.js + SQLite, one process (chosen)** | Cheap, simple to back up (one file). Needs a server with a persistent disk. |
| Browser-only app | Simplest, but clearing the browser erases the money records. |
| Hosted cloud database | No server care, but monthly cost and a third party holding the data. |

## Cash rules
- `expected = opening count + cash sales - voided sales + cash in - cash out`
- `difference = counted - expected`: 0 is correct, below is short, above is over.
- Only one shift is open at a time, because there is one drawer.
- A new shift's opening count is compared with what the last shift left, adjusted by any cash the
  admin moved between shifts.
- Closed shifts are final. Only the admin can void a sale, and only while its shift is open.
- Only the person who opened a shift, or an admin, can sell on it or close it.
- A shift's sales belong to the date it opened, even if it runs past midnight.
- Every sale and cash movement carries a unique id, so a retry after a dropped connection is never
  recorded twice.

## Installed app (PWA)
The service worker saves only the screens, network first, so tills update on their next start. It
never stores `/api` answers: an old drawer amount would be worse than none. Offline selling is left
out on purpose, because two devices could then disagree about the one cash drawer.

## Look
Apple's interface style, in VIYA's colors: soft grouped surfaces on light gray, a translucent bar with
a floating pill menu (a tab bar on phones), iOS switches, steppers, alerts and sheets, and short
springy motion that answers a touch. Navy `#181C35` is text and primary buttons; logo red `#CB1517` is
kept for the charge button and the selected tab. Apple devices use San Francisco; others get Inter and
IBM Plex Sans Arabic. The cash count shows each note as a card in its own color that fills when counted.

## Not included
Stock levels, receipt printing, card payments, supplier purchases.
