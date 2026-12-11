# Gahin — Jan–Dec sinking funds & envelopes

A mobile-first budgeting prototype for GCash, Maya, GoTyme, SeaBank and Cash.
Data stays in this browser (`localStorage`). Nothing connects to a real wallet.

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## First launch

Choose your own balances or the sample data. Change a balance later by tapping it in Wallets; the difference is logged as a correction. Settings can erase everything.

## Install and offline

Release builds (`npm run build`) include an app manifest and a service worker, so Gahin can be added to the home screen and opens without a connection. This needs `https` (or `localhost`); a plain `http` address on your network won't do it. Host `dist/` at the root of a domain.

## Money rules

- All amounts are whole centavos.
- Safe to Spend = total in wallets − saved in buckets − split pay not yet moved − unspent weekly wants.
- Paydays follow the schedule in Settings: the 15th and 30th (the default), chosen days, weekly, every 2 weeks, or no fixed date (paced by the week). A payday already split isn't counted again.
- Suggested amounts are rounded up to a whole peso. If pay is short, the soonest due date is funded first.
- Interest rates only give an estimate. Balances change when you log interest.
- Paying a monthly bill, any amount, moves it to next month. An event moves to next year once its target is spent.

Money changes and deletions ask for confirmation first (`useFeedback().ask`), then report in a snackbar. Preferences (language, theme, hidden balances, settings) save at once and only show the snackbar.

The gear icon holds Settings: language (EN / BIS), light or dark, privacy, emergency fund target, incomes, wants cap, backup and reset.

## Tools

- **Tithe:** quick log → Tithe, always 10% of the income you enter.
- **Calendar:** the header button. Bills, debts, paydays and client dues by day, with Fund, Pay and Collect.
- **Petsa de Peligro Shield:** (Safe to Spend − unfunded dues before payday) ÷ days until payday.
- **Paliton Ba Nako?:** preview only; borrows from the latest-due bucket first.
- **13th Month:** Sweldo Split → simulator. Option A pays the smallest debt first, B funds events soonest first.
- **Debt snowball:** Buckets → Utang. A paid-off installment can move to another debt or goal.
- **Transfer tips:** shown with the checklist. Update `src/components/TransferTips.tsx` when bank fees change.

- **Phone reminders:** Calendar → Phone reminders opens each due date as a Google Calendar event (bills and debts monthly, goals yearly), so the phone can notify while Gahin is closed. Nothing is synced: changes are made in both places.
- **Daily expenses:** Overview shows today's spending against the daily budget, with earlier days under Daily history. Quick log can date an entry back.
- **Edit and delete:** tap an entry you logged by hand (Quick log, bill payments, interest). It restores wallets, buckets and wants. Records the app makes itself, and entries from before this version, are changed where they were made.
- **Start Next Month:** Buckets → top button. Moves unpaid bills and utang to the chosen month and releases what was saved for those bills.
- **Privacy mode:** the eye button. Masks amounts on screen; saved data and backups are not encrypted.
- **Backup / Restore:** Settings. A restore replaces everything after you confirm.
- **CSV export:** Settings. One file for balances, buckets and debts; one for the activity log.
- **Projected cashflow:** Sweldo Split. Income minus bills, debts, yearly goals and the wants cap, Jan–Dec.
- **Wants cap:** a weekly envelope. Quick log → Expense → Guilt-free wants; "New week" refills it.
- **Interest and analytics:** Wallets. Entries logged before this version count as "Other" unless they are tithes or utang.
- **Clients:** project fees, due dates and timestamped payments. Money owed isn't in Safe to Spend until you log the payment, which credits the wallet. "Undo" takes a payment back out; deleting a project keeps the money.
- **Card / BNPL swipe:** quick log → Card. Reserves the money in a cover bucket; pay it from Buckets.
- **Emergency Fund runway:** fund ÷ (monthly bills + utang installments), rounded down.

## Wallet icons

`src/assets/wallets/` holds the 192px app icons of GCash, Maya, GoTyme and SeaBank (now MariBank) from their Google Play listings, saved 2026-12-11. They are their owners' trademarks, used only to tell wallets apart; Gahin is not affiliated with any of them. `cash.svg` is our own drawing.

## Layout

- `src/lib` — money, dates, budget rules (a reducer), SMS parser, storage, translations (`i18n.ts`, `bis.ts`)
- `src/components` — one file per sheet or section

New text on screen goes through `t('English')`, with its Bisaya added to `src/lib/bis.ts`.
- `src/screens` — Overview, Calendar, Buckets, Wallets, Clients
