# Loan EMI Calculator

A small loan EMI (Equated Monthly Instalment) calculator built with **React + Vite**.
Enter a loan amount, annual interest rate and tenure, and it shows the monthly EMI,
total interest, total payment, and a repayment (amortization) schedule.
No external APIs are used — all calculations happen in the browser.

Built by **Shruti Yadav** as a frontend take-home sample task.

## Features

- Inputs for loan amount (₹), annual interest rate (%), and tenure, each with a
  number field and a synced slider.
- Tenure can be entered in **years or months** (toggle converts the value).
- Inline validation with clear error messages:
  - amount: ₹1,000 – ₹10,00,00,000 (₹10 crore)
  - annual interest rate: 0% – 50%
  - tenure: 1 month – 50 years, in whole months
  - empty, non-numeric and negative values are rejected.
- Outputs: monthly EMI, principal, total interest, total payment, and a
  principal-vs-interest proportion bar.
- Year-wise repayment summary, plus a toggle to see the full month-by-month
  amortization table (EMI, principal, interest, balance per month).
- Responsive layout (two columns on desktop, stacked on mobile) and accessible
  markup: labelled inputs, `aria-invalid` / `aria-describedby` on errors,
  live-region results, and proper table headers/captions.

## Formula

For a reducing-balance loan:

```
EMI = P · r · (1 + r)^n / ((1 + r)^n − 1)
```

- `P` — principal (loan amount)
- `r` — monthly interest rate = annual rate (%) / 12 / 100
- `n` — tenure in months

At 0% interest the formula would divide by zero, so the EMI is simply
`P / n` (principal split evenly across the months).

Example: ₹5,00,000 at 10% p.a. for 5 years → EMI ≈ **₹10,624/month**,
total interest ≈ ₹1,37,411, total payment ≈ ₹6,37,411.

## Run locally

Requires Node.js (developed with Node 24) and npm.

```bash
npm install
npm run dev      # start the dev server (Vite prints the local URL)
```

Other scripts:

```bash
npm test         # run unit tests (Vitest)
npm run build    # production build into dist/
npm run preview  # preview the production build locally
npm run lint     # lint with oxlint
```

## Project structure

```
index.html            Page shell
src/main.jsx          React entry point
src/App.jsx           Calculator UI (inputs, results, schedule tables)
src/App.css           Component styles
src/index.css         Theme variables and base styles
src/lib/emi.js        Pure EMI/validation/formatting logic (no React)
src/lib/emi.test.js   Unit tests for the logic in emi.js
```

The calculation and validation logic lives in `src/lib/emi.js`, separate from
the UI, so it can be tested directly and reused as a component elsewhere.

## Tests

Unit tests (Vitest) cover:

- EMI against known values (e.g. ₹5 lakh, 10%, 5 years → ₹10,623.52/month;
  ₹10 lakh, 8.5%, 20 years → ₹8,678.23/month)
- 0% interest and 1-month edge cases
- totals adding up (total payment = principal + total interest)
- amortization schedule ending at a zero balance and repaying the full principal
- year-wise summary grouping, including a partial final year
- validation: empty/non-numeric/negative/out-of-range/fractional-month inputs,
  and years↔months conversion

## Assumptions

- Interest is charged monthly on the reducing balance at a fixed annual rate
  (monthly rate = annual rate / 12); the rate does not change during the loan.
- EMI is paid at the end of each month; there are no processing fees, taxes,
  insurance, moratorium periods or prepayments.
- Amounts are in Indian rupees (₹) and displayed rounded to the nearest rupee
  with Indian digit grouping; calculations use full precision internally.
- The final month's payment clears the exact remaining balance, so the
  schedule always ends at ₹0.
