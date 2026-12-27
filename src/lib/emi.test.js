import { describe, expect, it } from 'vitest';
import {
  calculateEmi,
  calculateLoan,
  summarizeByYear,
  validateLoanInput,
} from './emi.js';

describe('calculateEmi', () => {
  it('matches the standard reducing-balance formula', () => {
    // ₹5,00,000 at 10% p.a. for 5 years (60 months).
    const emi = calculateEmi({
      amount: 500_000,
      annualRatePercent: 10,
      tenureMonths: 60,
    });
    expect(emi).toBeCloseTo(10_623.52, 2);
  });

  it('matches a second known case (₹10 lakh, 8.5%, 20 years)', () => {
    const emi = calculateEmi({
      amount: 1_000_000,
      annualRatePercent: 8.5,
      tenureMonths: 240,
    });
    expect(emi).toBeCloseTo(8_678.23, 2);
  });

  it('splits the principal evenly at 0% interest', () => {
    const emi = calculateEmi({
      amount: 120_000,
      annualRatePercent: 0,
      tenureMonths: 12,
    });
    expect(emi).toBe(10_000);
  });

  it('repays a 1-month loan with one month of interest', () => {
    const emi = calculateEmi({
      amount: 100_000,
      annualRatePercent: 12,
      tenureMonths: 1,
    });
    expect(emi).toBeCloseTo(101_000, 6);
  });
});

describe('calculateLoan', () => {
  it('totals add up: total payment = principal + total interest', () => {
    const result = calculateLoan({
      amount: 500_000,
      annualRatePercent: 10,
      tenureMonths: 60,
    });
    expect(result.totalPayment).toBeCloseTo(500_000 + result.totalInterest, 6);
    expect(result.totalPayment).toBeCloseTo(result.emi * 60, 0);
    expect(result.totalInterest).toBeGreaterThan(0);
  });

  it('has zero interest at 0% rate', () => {
    const result = calculateLoan({
      amount: 120_000,
      annualRatePercent: 0,
      tenureMonths: 12,
    });
    expect(result.totalInterest).toBeCloseTo(0, 6);
    expect(result.totalPayment).toBeCloseTo(120_000, 6);
  });

  it('amortization schedule ends at a zero balance and repays the principal', () => {
    const result = calculateLoan({
      amount: 500_000,
      annualRatePercent: 10,
      tenureMonths: 60,
    });
    expect(result.schedule).toHaveLength(60);
    expect(result.schedule.at(-1).balance).toBe(0);

    const principalPaid = result.schedule.reduce((sum, row) => sum + row.principal, 0);
    expect(principalPaid).toBeCloseTo(500_000, 6);

    // Interest share falls and principal share rises over time.
    expect(result.schedule[0].interest).toBeGreaterThan(result.schedule.at(-1).interest);
    expect(result.schedule[0].principal).toBeLessThan(result.schedule.at(-1).principal);
  });
});

describe('summarizeByYear', () => {
  it('groups months into years, keeping a partial final year', () => {
    const { schedule } = calculateLoan({
      amount: 100_000,
      annualRatePercent: 10,
      tenureMonths: 30,
    });
    const years = summarizeByYear(schedule);
    expect(years).toHaveLength(3);
    expect(years.at(-1).balance).toBe(0);

    const principal = years.reduce((sum, row) => sum + row.principal, 0);
    expect(principal).toBeCloseTo(100_000, 6);
  });
});

describe('validateLoanInput', () => {
  const valid = {
    amount: '500000',
    annualRatePercent: '10',
    tenure: '5',
    tenureUnit: 'years',
  };

  it('accepts valid input and converts years to months', () => {
    const { errors, values } = validateLoanInput(valid);
    expect(errors).toEqual({});
    expect(values).toEqual({
      amount: 500_000,
      annualRatePercent: 10,
      tenureMonths: 60,
    });
  });

  it('accepts tenure entered directly in months and a 0% rate', () => {
    const { errors, values } = validateLoanInput({
      amount: '120000',
      annualRatePercent: '0',
      tenure: '12',
      tenureUnit: 'months',
    });
    expect(errors).toEqual({});
    expect(values.tenureMonths).toBe(12);
  });

  it('rejects empty fields', () => {
    const { errors } = validateLoanInput({
      amount: '',
      annualRatePercent: '',
      tenure: '',
      tenureUnit: 'years',
    });
    expect(errors.amount).toBeTruthy();
    expect(errors.annualRatePercent).toBeTruthy();
    expect(errors.tenure).toBeTruthy();
  });

  it('rejects non-numeric and negative values', () => {
    const { errors } = validateLoanInput({
      amount: 'abc',
      annualRatePercent: '-2',
      tenure: '-5',
      tenureUnit: 'years',
    });
    expect(errors.amount).toBeTruthy();
    expect(errors.annualRatePercent).toBeTruthy();
    expect(errors.tenure).toBeTruthy();
  });

  it('rejects values outside the sensible ranges', () => {
    expect(validateLoanInput({ ...valid, amount: '500' }).errors.amount).toBeTruthy();
    expect(
      validateLoanInput({ ...valid, amount: '200000000' }).errors.amount,
    ).toBeTruthy();
    expect(
      validateLoanInput({ ...valid, annualRatePercent: '60' }).errors
        .annualRatePercent,
    ).toBeTruthy();
    expect(validateLoanInput({ ...valid, tenure: '51' }).errors.tenure).toBeTruthy();
    expect(
      validateLoanInput({ ...valid, tenure: '601', tenureUnit: 'months' }).errors
        .tenure,
    ).toBeTruthy();
  });

  it('rejects fractional months', () => {
    const { errors } = validateLoanInput({
      ...valid,
      tenure: '1.5',
      tenureUnit: 'months',
    });
    expect(errors.tenure).toBeTruthy();
  });

  it('accepts fractional years that make whole months (1.5 years = 18 months)', () => {
    const { errors, values } = validateLoanInput({ ...valid, tenure: '1.5' });
    expect(errors).toEqual({});
    expect(values.tenureMonths).toBe(18);
  });
});
