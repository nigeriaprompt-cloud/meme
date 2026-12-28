# Progress

- 2026-12-27: requirements, plan and prompts saved. No app code yet.
- 2026-12-27: owner decided on code-only intelligence, no external AI.
- 2026-12-27: step 1 done: Vite, React, Tailwind app shell, navigation, empty states, motion.
- 2026-12-27: step 2 done: profiles, currency, IndexedDB (Dexie), delete profile and all data.
  Passcode comes in step 9. Later tables must be cleared in deleteProfile (src/db.ts).
- 2026-12-27: step 3 done: CSV/XLSX upload, column mapping, preview, import deletion, samples in
  public/samples (totals in TOTALS.md), tests (`npm test`). Excel uses read-excel-file (first sheet
  only, no .xls) because the SheetJS CDN was blocked. 
- 2026-12-27: step 4 done: duplicate review and balance/future-date warnings (src/import/validate.ts).
  Fingerprints are computed when comparing, not stored.
- 2026-12-27: step 5 done: categories (src/categories.ts), transaction list with search and filters,
  remembered corrections (rules table). Categories are computed when read; only user choices are
  stored, so use categorise() everywhere. "Own transfer" must be excluded in step 6.
- 2026-12-27: step 6 done: calculation engine (src/calc.ts) with tests. Own transfers, savings and
  loans are not income or spending. Refunds and reversals count as money in. No screens yet.
- 2026-12-27: step 7 done: Home dashboard (src/Dashboard.tsx): year/month view, monthly chart,
  category bars. Chart colours plum and #e0669a passed a colour-blind check.
- 2026-12-27: step 8 done: annual report at #report-YEAR (src/Report.tsx), PDF through the browser's
  print dialog. Computed live, so the planned reports table is not needed.
- 2026-12-27: step 9 done, Phase 1 complete: app-wide passcode (AES-256-GCM, PBKDF2; src/vault.ts),
  5 minute auto-lock, encrypted .meme backups. Data rows are encrypted when the passcode is on, so
  read and write them ONLY through src/db.ts functions. The passcode is app-wide, not per profile.
- 2026-12-27: step 10 done: leak detection (src/leaks.ts, thresholds at the top) and Insights screen
  with evidence. Step 11 adds why it matters, action and estimated impact to each finding.

- 2026-12-27: step 11 done: each finding shows why it matters, action and estimated impact
  (src/leaks.ts). Impact is left empty when it cannot be calculated; impacts overlap, so never total
  them. npm test and the build were not run (packages could not be installed); run both.

- 2026-12-27: step 13 done: health score and personality (src/health.ts, weights and targets at the
  top), shown on Insights. Step 12 was skipped at the owner's request. Tests not run via npm.

- 2026-12-27: step 14 done: quick question buttons on Insights (src/questions.ts, src/Ask.tsx),
  for a month or the year. npm test and the build have not been run for steps 11, 13 and 14.

- 2026-12-27: step 15 done: MEME Wrapped story slides at #wrapped-YEAR (src/wrapped.ts,
  src/Wrapped.tsx), opened from Home. Manual Next/Back. npm test and the build not yet run.

- 2026-12-27: step 17 done: "what if" savings sliders at #whatif-YEAR (src/whatif.ts,
  src/WhatIf.tsx), opened from Home. Step 16 was skipped at the owner's request. npm test and the
  build not yet run.

- 2026-12-27: step 18 done. GitHub Actions (.github/workflows/check.yml) now runs tests, the build
  and scripts/check-screens.mjs (phone-size layout, accessibility, outside requests) on every push.
  All passed, including steps 11 to 17. Check that run after each push. Not yet checked by eye or
  with a screen reader.

- 2026-12-27: design refresh (owner request): figure-first Home, serif headings (system fonts),
  soft cards, health ring, CSS-only motion (src/index.css). No new packages.

- 2026-12-27: owner requests on the design branch: CSS 3D background (pause under More), data
  protection page at #security (keep it true to src/vault.ts and src/db.ts), "Continue as guest".

- 2026-12-27: owner requests, live on main: month names everywhere (src/dates.ts), monthly figures
  on Home, Home heading "Year YYYY", optional music button (src/sound.ts, made in the browser).

- 2026-12-27: owner wants adventure music, on by default (src/theme.ts, src/sound.ts). It starts
  at the first tap (browser rule); turning it off is remembered.

- 2026-12-27: owner's real priority for Insights: people (who, how often, usual amount, per day and
  month), time of day, and charges; OPay OWealth/auto-save moves must not be counted. Done in
  src/people.ts and src/Money.tsx; older advice is under the Advice tab. Times are now read from
  statements (old imports must be re-imported). The OPay layout is based on public descriptions, not
  yet checked against a real export.

- 2026-12-27: owner says Left over (about ₦2m) does not match their OPay statement (about ₦4m in,
  ₦4m out). Added a statement check on Home and broader wallet wording. Real cause NOT confirmed:
  needs their OPay description wording and the check's figures.

- 2026-12-27: reversed payments (category "Reversed") no longer count as income and spending.
  PalmPay, Moniepoint and Kuda layouts are not checked against real exports.

- 2026-12-27: wallet + savings reconciliation. Cause of inflated income: only the first sheet was
  read, so wallet lines "Withdrawal and Payment" (money coming back from savings) counted as income.
  Now every sheet is read, accounts are checked (opening + credits - debits = closing), lines are
  matched by reference, amount and date (src/reconcile.ts), and pot wording with no partner is
  "Unmatched". Fixture is invented: never commit a real statement. Older imports must be deleted and
  imported again. Open: transfers in the holder's own name and bank names such as CARBON read as loans.

- 2026-12-27: OPay adapter (src/import/opay.ts) detects what a file holds: wallet only, savings only,
  both, several sections per sheet, or no metadata. One-sided pot lines are "Unmatched". Tests are
  synthetic (src/import/opay.test.ts). Not supported: PDF, .xls, password-protected files, layouts
  with non-English headings. The older OPay wording rule in src/categories.ts still applies to all banks.

- 2026-12-27: owner wants Home about spending habits only. Removed the income/balance, loans, own
  account and statement-check sections from Home; added a daily calendar of who was paid, top
  recipients, an hour dial and weekday bars (src/SpendingCharts.tsx). Reconciliation still runs.

- 2026-12-28: branch milestones-and-revenue (owner request): business revenue growth and top payers on
  Home (business profiles), and shareable milestone cards at #milestones-YEAR with amounts hidden
  by default and no names. This covers most of step 16.

- 2026-12-28: owner request: business Home is now about money coming in (src/BusinessHome.tsx).
  Insights > Advice shows behaviour advice on money in and spending (src/advice.ts) instead of
  the "check this / unusual" findings. src/leaks.ts stays for other features.

- 2026-12-28: business Home has a Money in / Money out switch (owner request).

- 2026-12-28: calendar, clock and weekdays added to the business Money in view (owner request).

- 2026-12-28: the Money in / Money out switch shows on personal Home too.

**Next step:** 12 (year-over-year comparison), then 16 (shareable cards); both were skipped.

- 2026-12-28: owner request: Wrapped and milestones are now full-screen 9:16 stories, like a WhatsApp
  status (src/Story.tsx): progress bars, tap to move, hold to pause, and "Share to status" makes a
  1080x1920 picture on the device (src/storyImage.ts, replaces shareCard.ts). Shared pictures hide
  amounts unless ticked and never carry names.

- 2026-12-28: owner request: after choosing a file, Save is at the top of the check screen and stays
  in view while scrolling. Not saved automatically, so wrong columns can be caught first.

- 2026-12-28: owner request: PalmPay adapters (src/import/palmpay.ts, palmpayBusiness.ts) on the
  shared engine. New category "To confirm" for money whose purpose is unknown: not counted as income
  or spending until the person chooses. Failed/pending lines are skipped for every bank. Layouts come
  from the owner's description and invented samples; no real PalmPay file has been tested. No PDF.

- 2026-12-28: owner request: Moniepoint adapter (src/import/moniepoint.ts): Standard, Extended,
  Terminal, and Business Summary (never imported). A settlement is not counted as income when its
  terminal sales are imported (matched by date, up to 2 days, and amount). Column layouts are
  detected, fixtures are invented, no real Moniepoint file tested. Excel/CSV only, no PDF.

- 2026-12-28: owner request: Kuda adapter (src/import/kuda.ts); wider column detection for GTBank,
  UBA, Access and other banks; a "What were these?" list on Transactions for items to confirm; advice
  says when items are waiting; removed the "later build step" message. Still no PDF (needs a PDF
  library, and package installs are blocked in this account's build sessions). Not done: step 12.

- 2026-12-28: owner request: accuracy pass. Fixed: opening/closing/total lines counted as money;
  "+5,000", "N5,000", "May 1, 2026" and Excel day numbers skipped. A sheet that repeats another is
  left out. Bank name read from titles/file name. Transactions asks about possible moves between own
  banks (same amount, within a day). OPay handling unchanged.

- 2026-12-28: owner request: removed the Loans category, every loan heading and the loan part of the
  health score (this replaces the loan rules in the PalmPay request). Money described as a loan now
  counts as ordinary money. Removed the "did you move your own money / counted twice" question and
  notices, and the advice item about uncounted money.

- 2026-12-28: owner request: sponsor footer (theprompt.org.ng and the owner's public WhatsApp number).
