# Notebook Budget

A cozy, hand‑written, notebook‑style money tracker. It smells like paper, flips like pages, and keeps your budget tidy without feeling like a spreadsheet.

## Version 2.0

**Before upgrading**, export a JSON backup from Settings and close older tabs. Keep the file somewhere private outside the browser. Older releases cannot read the new format.

- **Accounts** lets you name each account and enter a starting balance in INR. Older entries belong to Main. Starting balances apply before the first recorded month. Accounts shows all recorded actuals and transfers, including future-dated ones. Home shows the combined balance through the selected month.
- **Transfers** records a single movement between two accounts. It affects both balances and leaves combined income, spending and budgets unchanged. Remove a transfer to reverse both sides. Download transfer history separately from the transaction CSV.
- **Payments** schedules 1–120 occurrences including the first date, daily, weekly, monthly or yearly. Monthly dates follow the original day where possible. Check pending, overdue and paid items, skip one, or change or stop the remaining unpaid series. Older plans remain individual entries. Marking an item paid or received adds one actual on the selected payment date and preserves the plan. Delete that actual to reopen the plan. The app never contacts a bank or moves real money.
- **Goals** reserves money inside an account. Reserve or release funds, track progress and see a monthly contribution estimate for dated goals. Reservations leave balances and spending unchanged. Later spending or transfers can leave a shortfall, shown in Accounts.
- **Analytics** compares the last 3, 6, 12 or 24 months ending in the selected month with the preceding period. Review cash flow, net against plan, closing balances, savings rate and top expenses by account. Budgets apply across accounts.

## Install and use offline

Open the production site online over HTTPS, then wait for “Ready for offline use” in Settings. Choose **Install app** when offered, use the browser install menu, or choose Share → Add to Home Screen in Safari. Open the installed app online once and confirm readiness there. Close all notebook windows and reopen to activate a pending update.

The service worker caches pages, scripts, icons and fonts. Financial data stays in local storage. Different browsers, devices, installations and preview domains can have separate storage. Use JSON backups to move data and export before uninstalling or clearing site data. There is no automatic sync.

## ✨ Highlights
- Double red margin lines and blue page rules for a real notebook vibe
- Smooth, page‑turn style tab transitions (snappy and gentle)
- Zero visual clutter: no hard borders, clean ink-like UI
- Mobile friendly from day one

## 📒 Home (Entries)
- Add Income/Expense with a single click
- Entries sorted in ascending date order (oldest → newest)
- Inline edit/delete
- Smart currency formatting (INR)
- Dates appear before the red margin lines (like notes in the margin!)

## 📈 Analytics
- Overview lines for Planned vs Actual (Income, Expense, Net)
- Category Breakdown stacked right under the overview (no extra tab)
- Simple, visible colors and clean tooltips

## 💡 Budget Planning
- Per‑category budgets with notebook‑style inputs (transparent, no chrome)
- Earned vs Spent labeling (income and expense are tracked separately)
- Remaining/Left calculations per category
- Budget vs Actual bar chart (vivid colors and crisp lines)

## ⚙️ Settings
- Add/remove categories fast
- Import/Export all data as JSON (backup and restore)
- Clear all data (with confirmation)

## 🗃️ Data & Storage
- Local‑first: everything stored in the browser (localStorage)
- Export → a single JSON you can keep anywhere
- Import → drop the JSON back in and keep rolling

## 🧠 Quality of Life
- ResizeObserver warnings squashed for quieter consoles
- Light but expressive animations
- Intentional spacing so text starts after the double red lines

## 🛠️ Tech Stack
- React + TypeScript + Vite
- Tailwind + shadcn/ui components
- framer‑motion animations
- Recharts for graphs
- date‑fns for friendly dates

## 🚀 Local Development
- pnpm install
- pnpm dev (opens at http://localhost:8080)

Build output lives in `dist/spa`.

## 🔐 Notes
- No secrets in code; if you need environment vars, add them at deploy time.

Happy budgeting — and doodling in the margins! ✍️📘

## v1.2 everyday budgeting

- Home shows the selected month regardless of search filters. Opening balance adds up earlier recorded actuals plus account starting balances. Closing balance adds this month’s net. Savings rate divides monthly net by actual income and is unavailable when income is zero.
- Daily allowance divides the remaining expense budget by days left including today, rounded down to the nearest paise. Future months use all days. Planned spending and income are excluded from actual balances.
- Home searches notes, categories, dates and amounts. Expand Filters for category, planned or actual status, inclusive dates and all-month search. Select a type tab to narrow results. Export CSV downloads these results. Settings exports all transactions as CSV. Spreadsheet text starting with formula characters receives a protective apostrophe.
- Delete an entry on Home or in the Settings log and choose Undo within 15 seconds on that page. Reloading, switching pages or restoring a backup ends the undo opportunity.
- Budget templates save positive spending limits and income targets. Apply a named template or copy the previous month after reviewing the amounts. Matching budgets update, unrelated categories stay unchanged and no transactions are created. Deleting a template leaves applied budgets intact.
- Spending indicators turn amber at 80% and show the excess in red above 100%. Spending without a positive limit is labeled unbudgeted and still counts toward total spending.

## Backups and financial rules

- Home and Analytics show planned transactions separately from actuals. Budget Planning uses those plans as defaults. A manual budget overrides the default for one month, category and transaction type. Use × to reset the override. A manual limit does not create a transaction.
- Selecting a month persists in the current tab. New entries follow their calendar date. Each occurrence can be edited separately.
- Settings exports version 4 JSON with entries, categories, budgets, templates, accounts, transfers, goals and payment links. v2.0 reads original, v1.1 and v1.2 backups. Keep a copy outside the browser. The file contains personal financial information in plain text.
- Existing local records migrate on the first successful save. Misfiled legacy entries move to their dated month. Old budget rows have no type, so the app uses matching transactions, falling back to expense for mixed activity. Without activity, Salary and Freelance default to income. Review migrated budgets, especially mixed categories.
- Import validates the entire file before offering Merge or Replace. Merge preserves local records on matching IDs and local overrides on matching month, type and category. Merge also preserves local templates when names match regardless of case. Distinct accounts with the same name must be renamed before merging. Original unversioned exports omit budgets. Replace discards existing budgets absent from the file.
- Restore previous snapshot swaps the current notebook with the single pre-import copy stored in the same browser. Clear All Data removes both. If storage is full, export your data before freeing space.

## Regression checks

Run `pnpm test`, `pnpm typecheck` and `pnpm build`. For the optional end-to-end check, install Python Playwright with `python -m pip install playwright` and `python -m playwright install chromium`. Start `pnpm exec vite preview --host 127.0.0.1 --port 4173` after building. In another terminal run `python tests/browser.py`. The test uses synthetic data in a fresh Chromium context. It checks migration, offline navigation and recording, JSON restore and layouts from 320 to 1440 pixels. Service worker tests require the production build.
