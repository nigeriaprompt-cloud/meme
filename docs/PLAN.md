# Technical plan

## Key decision: data stays on the user's device
With no hosted database, statements are read and stored in the browser (IndexedDB).
Nothing is uploaded, which is good for privacy.

What this changes from the requirements:
- "Accounts" are profiles on one device with an optional passcode that encrypts the data.
  There are no online logins and no sync between devices.
- A forgotten passcode cannot be recovered.
- Users can export an encrypted backup and import it on another device.
- No external or paid AI. All intelligence is code running on the device (see below).

## Intelligence (code only)
- Categorise transactions and remember user corrections.
- Find leaks: subscriptions, repeat charges, bank charges, possible duplicates,
  price increases, unusual spending.
- Compare months and years; health score and financial personality.
- Advice with finding, evidence, why it matters, action and estimated impact,
  using only the user's real figures. Say when there is not enough data.
- "Investigation" means set question buttons answered by code.
- Do not add an AI service unless the owner asks for it.

## Stack
- Vite, React, TypeScript
- Tailwind CSS
- Dexie (IndexedDB), Web Crypto for encryption
- Papa Parse for CSV; SheetJS 0.20.3 or later (from cdn.sheetjs.com, not the old npm
  release) for Excel, loaded only when needed
- Small hand-built SVG charts, CSS transitions for motion
- Vitest for tests

## Design
| Use | Colour |
|---|---|
| Primary (plum) | #6D2E8C |
| Accent (rose) | #C2376B |
| Soft highlight (lilac) | #EBDDF5 |
| Background (blush white) | #FFF8FA |
| Text | #2A1B2E |
| Money in | #17795E |
| Money out | #B4434E |

Rounded cards, generous spacing, bottom tab bar on phones (Home, Upload,
Transactions, Insights, More), sidebar on desktop. Motion lasts 150 to 300 ms,
respects "reduce motion". Never rely on colour alone.

## Data schema (IndexedDB)
- profiles: id, name, mode (personal|business), currency, createdAt, passcodeSalt
- imports: id, profileId, fileName, importedAt, rowCount, columnMapping
- transactions: id, profileId, importId, date, description, amountMinor (integer),
  direction (in|out), balanceMinor, category, categorySource (auto|user), fingerprint
- rules: id, profileId, match, category
- reports: id, profileId, year, createdAt, snapshot

## Rules
- Transfers between own accounts are excluded from income and spending.
- Possible duplicates are shown to the user, never silently deleted.
- Health score shows each factor and its weight.
