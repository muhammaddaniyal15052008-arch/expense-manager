# Expense Manager

A responsive personal expense tracker built with React. Record spending in Pakistani rupees (PKR), view transaction history, and explore spending totals by category and time period.

**[Open the live demo](https://expense-manager-opal-omega.vercel.app/)** · Also hosted on [GitHub Pages](https://muhammaddaniyal15052008-arch.github.io/expense-manager/).

## Features

- Record expenses in PKR, with a date, category and optional note.
- Create custom categories and reuse them after reopening the app; search compact category and currency pickers.
- View today's and monthly spending, set a month-specific budget, and track remaining spending.
- Search and filter transactions by category, text and date; edit or delete individual entries.
- Export the filtered transaction list as a CSV in original PKR amounts.
- Download a full, private JSON backup of all saved local expenses, custom categories and budgets from Transactions. This is independent of filters. Guest mode exports backups, but does not restore JSON or sync between URLs, browsers or devices; use the same URL and browser profile to view existing local records.
- Explore spending for a selected month, current year or all time, with category breakdowns and transaction statistics.
- Choose a display currency using ExchangeRate-API when available; amounts always remain stored in PKR.
- Expenses, custom categories and budgets stay in browser-local storage. No account or bank connection is required.

## Screens and navigation

| Screen | Purpose |
| --- | --- |
| Overview (`#/`) | Summary, budget, quick expense entry, seven-day activity and recent transactions. |
| Transactions (`#/history`) | Search, filter, edit, delete and export transactions. |
| Insights (`#/totalexpense`) | Reports and spending breakdowns by chosen period. |

The original version's screenshots remain in `docs/screenshots/` for reference; the live demo has the refreshed green dashboard design.

## Tech stack

- React 19 and React Context
- Vite
- Tailwind CSS 4
- React Router
- Axios and ExchangeRate-API
- Browser local storage

## Run locally

Install a supported Node.js LTS version (22.12 or later) and npm, then run:

```bash
git clone https://github.com/muhammaddaniyal15052008-arch/expense-manager.git
cd expense-manager
npm ci
npm run dev
```

Open the local URL printed by Vite.

```bash
npm run build   # production build
npm run lint    # ESLint checks
npm test        # automated regression tests
npm run preview # preview the production build
```

## Project structure

```text
src/
├── components/
│   ├── Navbar.jsx
│   └── TotalExpense.jsx
├── context/
│   ├── CurrencyContext.jsx
│   └── ExpenseContext.jsx
├── pages/
│   ├── Dashboard.jsx
│   └── History.jsx
├── App.jsx
└── main.jsx
```

## Data and exchange rates

This is a front-end learning project, not a bank-connected or multi-user finance application. Expenses and preferences remain in the current browser's local storage; clearing site data removes them. The two demo hosts have separate browser storage, so records do not sync between them. Export a CSV periodically if you need a separate record. Converted amounts are estimates; when a requested rate is unavailable, the application displays PKR rather than presenting an unconverted amount as another currency. No server-side account or database is required.

## Author

Muhammad Daniyal — a web development project exploring React state, routing, persistent browser data, and API integration.
