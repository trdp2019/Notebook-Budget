# Notebook Budget

A cozy, hand‑written, notebook‑style money tracker. It smells like paper, flips like pages, and keeps your budget tidy without feeling like a spreadsheet.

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
- Import/Export all data as JSON (backup, sync, share)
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

## v1.1 backups and financial rules

- Home and Analytics show planned transactions separately from actuals. Budget Planning uses those plans as defaults. A manual budget overrides the default for one month, category and transaction type. Use × to reset the override. A manual limit does not create a transaction.
- Selecting a month persists in the current tab. New entries follow their calendar date. New plans can repeat for 1–120 months including the first month. Each occurrence can be edited separately.
- Settings exports version 2 JSON with entries, categories and saved budget overrides. Keep a copy outside the browser. The file contains personal financial information in plain text.
- Existing local records migrate on the first successful save. Misfiled legacy entries move to their dated month. Old budget rows have no type, so the app uses matching transactions, falling back to expense for mixed activity. Without activity, Salary and Freelance default to income. Review migrated budgets, especially mixed categories.
- Import validates the entire file before offering Merge or Replace. Merge preserves local records on matching IDs and local overrides on matching month, type and category. Older exports omit budgets. Replace discards existing budgets absent from the file.
- Restore previous snapshot swaps the current notebook with the single pre-import copy stored in the same browser. Clear All Data removes both. If storage is full, export your data before freeing space.

## Regression checks

Run `pnpm test`, `pnpm typecheck` and `pnpm build`. For the optional end-to-end check, install Python Playwright with `python -m pip install playwright` and `python -m playwright install chromium`. Start `pnpm exec vite preview --host 127.0.0.1 --port 4173` after building. In another terminal run `python tests/browser.py`. The test uses a fresh browser context with synthetic data.
