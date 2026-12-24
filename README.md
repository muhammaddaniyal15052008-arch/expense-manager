# Expense Manager

A responsive personal expense tracker built with React. Record spending in Pakistani rupees (PKR), view transaction history, and explore spending totals by category and time period.

**[Open the live demo](https://muhammaddaniyal15052008-arch.github.io/expense-manager/)** · Hosted on GitHub Pages.

## Features

- Add an expense with an amount, category, optional description, and date.
- View recent expenses and delete individual transactions.
- Filter transaction history by category.
- See all-time, monthly, and yearly totals, transaction counts, average, highest and lowest expenses, and a category breakdown.
- Choose a display currency; amounts are stored in PKR and converted for display using ExchangeRate-API when available.
- Keep expense records in the browser using local storage.

## Screens and navigation

| Screen | Purpose |
| --- | --- |
| Dashboard (`#/`) | Add an expense and review recent spending. |
| History (`#/history`) | Browse and filter transactions by category. |
| Total Expense (`#/totalexpense`) | Review spending statistics and category breakdowns. |

## Screenshots

Screenshots from the running app; the history and summary use fictional example transactions.

### Dashboard

![Expense dashboard](docs/screenshots/expense-dashboard.jpg)

### Transaction history

![Expense history](docs/screenshots/expense-history.jpg)

### Spending summary

![Expense totals and categories](docs/screenshots/expense-summary.jpg)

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

This is a front-end learning project, not a bank-connected or multi-user finance application. Expenses remain in the current browser's local storage; clearing site data removes them. Converted amounts are estimates; when a requested rate is unavailable, the application displays PKR rather than presenting an unconverted amount as another currency. No server-side account or database is required.

## Author

Muhammad Daniyal — a web development project exploring React state, routing, persistent browser data, and API integration.
