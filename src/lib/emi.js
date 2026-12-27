// Pure EMI logic, kept separate from the UI so it can be unit-tested
// and explained without any React involved.

export const LIMITS = {
  amount: { min: 1000, max: 100_000_000 }, // ₹1,000 – ₹10 crore
  annualRatePercent: { min: 0, max: 50 },
  tenureMonths: { min: 1, max: 600 }, // 1 month – 50 years
};

/**
 * Monthly EMI for a reducing-balance loan.
 *
 *   EMI = P · r · (1 + r)^n / ((1 + r)^n − 1)
 *
 * P = principal (loan amount), r = monthly interest rate
 * (annualRatePercent / 12 / 100), n = tenure in months.
 * At 0% interest the formula would divide by zero, so the EMI is
 * simply the principal split evenly across the months.
 */
export function calculateEmi({ amount, annualRatePercent, tenureMonths }) {
  const monthlyRate = annualRatePercent / 12 / 100;

  if (monthlyRate === 0) {
    return amount / tenureMonths;
  }

  const growth = (1 + monthlyRate) ** tenureMonths;
  return (amount * monthlyRate * growth) / (growth - 1);
}

/**
 * Full result for a valid loan: EMI, totals, and the month-by-month
 * amortization schedule (interest / principal / balance per month).
 */
export function calculateLoan(input) {
  const { amount, annualRatePercent, tenureMonths } = input;
  const emi = calculateEmi(input);
  const monthlyRate = annualRatePercent / 12 / 100;

  const schedule = [];
  let balance = amount;

  for (let month = 1; month <= tenureMonths; month += 1) {
    const interest = balance * monthlyRate;
    // In the final month, clear whatever balance remains so rounding
    // never leaves a few paise outstanding.
    const principal = month === tenureMonths ? balance : emi - interest;
    const payment = principal + interest;
    balance = Math.max(0, balance - principal);

    schedule.push({ month, payment, principal, interest, balance });
  }

  const totalPayment = schedule.reduce((sum, row) => sum + row.payment, 0);
  const totalInterest = totalPayment - amount;

  return { emi, totalInterest, totalPayment, schedule };
}

/** Group a monthly schedule into one row per year (last year may be partial). */
export function summarizeByYear(schedule) {
  const years = [];

  for (const row of schedule) {
    const yearIndex = Math.floor((row.month - 1) / 12);
    if (!years[yearIndex]) {
      years[yearIndex] = {
        year: yearIndex + 1,
        principal: 0,
        interest: 0,
        balance: row.balance,
      };
    }
    years[yearIndex].principal += row.principal;
    years[yearIndex].interest += row.interest;
    years[yearIndex].balance = row.balance;
  }

  return years;
}

/**
 * Validate the raw form values. Inputs arrive as strings from the form;
 * tenure may be entered in months or years (`tenureUnit`).
 * Returns { errors, values } — `values` is the parsed loan
 * ({ amount, annualRatePercent, tenureMonths }) and is only
 * meaningful when `errors` is empty.
 */
export function validateLoanInput({ amount, annualRatePercent, tenure, tenureUnit }) {
  const errors = {};

  const parsedAmount = parseField(amount);
  if (parsedAmount === null) {
    errors.amount = 'Enter the loan amount.';
  } else if (parsedAmount < LIMITS.amount.min || parsedAmount > LIMITS.amount.max) {
    errors.amount = `Amount must be between ₹${formatNumber(LIMITS.amount.min)} and ₹${formatNumber(LIMITS.amount.max)}.`;
  }

  const parsedRate = parseField(annualRatePercent);
  if (parsedRate === null) {
    errors.annualRatePercent = 'Enter the annual interest rate.';
  } else if (
    parsedRate < LIMITS.annualRatePercent.min ||
    parsedRate > LIMITS.annualRatePercent.max
  ) {
    errors.annualRatePercent = `Rate must be between ${LIMITS.annualRatePercent.min}% and ${LIMITS.annualRatePercent.max}%.`;
  }

  const parsedTenure = parseField(tenure);
  let tenureMonths = null;
  if (parsedTenure === null) {
    errors.tenure = 'Enter the loan tenure.';
  } else {
    tenureMonths = tenureUnit === 'years' ? parsedTenure * 12 : parsedTenure;
    if (!Number.isInteger(tenureMonths)) {
      errors.tenure =
        tenureUnit === 'years'
          ? 'Tenure must add up to a whole number of months.'
          : 'Tenure must be a whole number of months.';
    } else if (
      tenureMonths < LIMITS.tenureMonths.min ||
      tenureMonths > LIMITS.tenureMonths.max
    ) {
      errors.tenure = 'Tenure must be between 1 month and 50 years.';
    }
  }

  return {
    errors,
    values: {
      amount: parsedAmount,
      annualRatePercent: parsedRate,
      tenureMonths,
    },
  };
}

function parseField(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

/** ₹ with Indian digit grouping, rounded to the nearest rupee for display. */
export function formatInr(value) {
  return inrFormatter.format(Math.round(value));
}

export function formatNumber(value) {
  return numberFormatter.format(value);
}
