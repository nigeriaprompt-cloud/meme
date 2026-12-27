# Progress

- 2026-12-27: requirements, plan and prompts saved. No app code yet.
- 2026-12-27: owner decided on code-only intelligence, no external AI.
- 2026-12-27: step 1 done: Vite, React, Tailwind app shell, navigation, empty states, motion.
- 2026-12-27: step 2 done: profiles, currency, IndexedDB (Dexie), delete profile and all data.
  Passcode comes in step 9. Later tables must be cleared in deleteProfile (src/db.ts).
- 2026-12-27: step 3 done: CSV/XLSX upload, column mapping, preview, import deletion, samples in
  public/samples (totals in TOTALS.md), tests (`npm test`). Excel uses read-excel-file (first sheet
  only, no .xls) because the SheetJS CDN was blocked. Step 4 adds fingerprint and duplicate review.

**Next step:** 4
