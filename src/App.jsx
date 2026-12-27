import { useMemo, useState } from 'react';
import {
  calculateLoan,
  formatInr,
  summarizeByYear,
  validateLoanInput,
} from './lib/emi.js';
import './App.css';

// Slider ranges cover common loans; the number fields accept the wider
// validated ranges (see LIMITS in lib/emi.js).
const SLIDERS = {
  amount: { min: 10_000, max: 10_000_000, step: 5_000 },
  annualRatePercent: { min: 0, max: 30, step: 0.1 },
  tenureYears: { min: 1, max: 30, step: 1 },
  tenureMonths: { min: 1, max: 360, step: 1 },
};

function clampToSlider(value, { min, max }) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

export default function App() {
  const [amount, setAmount] = useState('500000');
  const [annualRatePercent, setAnnualRatePercent] = useState('10');
  const [tenure, setTenure] = useState('5');
  const [tenureUnit, setTenureUnit] = useState('years');
  const [showFullSchedule, setShowFullSchedule] = useState(false);
  // Errors appear once a field has been touched, so the form does not
  // open covered in warnings.
  const [touched, setTouched] = useState({});

  const { errors, values } = validateLoanInput({
    amount,
    annualRatePercent,
    tenure,
    tenureUnit,
  });
  const isValid = Object.keys(errors).length === 0;

  const result = useMemo(
    () => (isValid ? calculateLoan(values) : null),
    // values is rebuilt each render; depend on its primitive fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isValid, values.amount, values.annualRatePercent, values.tenureMonths],
  );
  const yearSummary = useMemo(
    () => (result ? summarizeByYear(result.schedule) : []),
    [result],
  );

  function switchTenureUnit(unit) {
    if (unit === tenureUnit) return;
    const current = Number(tenure);
    if (Number.isFinite(current) && tenure !== '') {
      const converted = unit === 'months' ? current * 12 : current / 12;
      // Keep at most 2 decimals when converting months back to years.
      setTenure(String(Math.round(converted * 100) / 100));
    }
    setTenureUnit(unit);
  }

  const tenureSlider =
    tenureUnit === 'years' ? SLIDERS.tenureYears : SLIDERS.tenureMonths;

  return (
    <main className="page">
      <header className="page-header">
        <h1>Loan EMI Calculator</h1>
        <p>
          Enter a loan amount, annual interest rate and tenure to see the
          monthly EMI, total interest and a repayment breakdown.
        </p>
      </header>

      <div className="layout">
        <section className="card" aria-labelledby="inputs-heading">
          <h2 id="inputs-heading">Loan details</h2>

          <Field
            id="amount"
            label="Loan amount (₹)"
            value={amount}
            onChange={setAmount}
            onBlur={() => setTouched((t) => ({ ...t, amount: true }))}
            error={touched.amount ? errors.amount : undefined}
            slider={SLIDERS.amount}
            sliderLabel="Loan amount slider"
          />

          <Field
            id="rate"
            label="Annual interest rate (%)"
            value={annualRatePercent}
            onChange={setAnnualRatePercent}
            onBlur={() =>
              setTouched((t) => ({ ...t, annualRatePercent: true }))
            }
            error={
              touched.annualRatePercent ? errors.annualRatePercent : undefined
            }
            slider={SLIDERS.annualRatePercent}
            sliderLabel="Annual interest rate slider"
          />

          <div className="field">
            <div className="field-label-row">
              <label htmlFor="tenure">Loan tenure</label>
              <div className="unit-toggle" role="group" aria-label="Tenure unit">
                <button
                  type="button"
                  aria-pressed={tenureUnit === 'years'}
                  className={tenureUnit === 'years' ? 'active' : ''}
                  onClick={() => switchTenureUnit('years')}
                >
                  Years
                </button>
                <button
                  type="button"
                  aria-pressed={tenureUnit === 'months'}
                  className={tenureUnit === 'months' ? 'active' : ''}
                  onClick={() => switchTenureUnit('months')}
                >
                  Months
                </button>
              </div>
            </div>
            <input
              id="tenure"
              type="number"
              inputMode="decimal"
              min="0"
              value={tenure}
              onChange={(event) => setTenure(event.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, tenure: true }))}
              aria-invalid={Boolean(touched.tenure && errors.tenure)}
              aria-describedby={
                touched.tenure && errors.tenure ? 'tenure-error' : undefined
              }
            />
            <input
              type="range"
              aria-label={`Loan tenure slider (${tenureUnit})`}
              min={tenureSlider.min}
              max={tenureSlider.max}
              step={tenureSlider.step}
              value={clampToSlider(tenure, tenureSlider)}
              onChange={(event) => setTenure(event.target.value)}
            />
            {touched.tenure && errors.tenure && (
              <p className="error" id="tenure-error" role="alert">
                {errors.tenure}
              </p>
            )}
          </div>
        </section>

        <section className="card results" aria-labelledby="results-heading">
          <h2 id="results-heading">Your EMI</h2>
          {result ? (
            <div aria-live="polite">
              <p className="emi-value">{formatInr(result.emi)}</p>
              <p className="emi-caption">
                per month for {values.tenureMonths}{' '}
                {values.tenureMonths === 1 ? 'month' : 'months'}
              </p>

              <dl className="totals">
                <div>
                  <dt>Principal amount</dt>
                  <dd>{formatInr(values.amount)}</dd>
                </div>
                <div>
                  <dt>Total interest</dt>
                  <dd>{formatInr(result.totalInterest)}</dd>
                </div>
                <div>
                  <dt>Total payment</dt>
                  <dd>{formatInr(result.totalPayment)}</dd>
                </div>
              </dl>

              <ProportionBar
                principal={values.amount}
                interest={result.totalInterest}
              />
            </div>
          ) : (
            <p className="results-placeholder">
              Fix the highlighted fields to see your EMI.
            </p>
          )}
        </section>
      </div>

      {result && (
        <section className="card" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading">Repayment schedule</h2>

          <div className="table-wrap">
            <table>
              <caption>Year-wise summary</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Principal paid</th>
                  <th scope="col">Interest paid</th>
                  <th scope="col">Balance remaining</th>
                </tr>
              </thead>
              <tbody>
                {yearSummary.map((row) => (
                  <tr key={row.year}>
                    <th scope="row">{row.year}</th>
                    <td>{formatInr(row.principal)}</td>
                    <td>{formatInr(row.interest)}</td>
                    <td>{formatInr(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="toggle-schedule"
            aria-expanded={showFullSchedule}
            onClick={() => setShowFullSchedule((show) => !show)}
          >
            {showFullSchedule
              ? 'Hide monthly schedule'
              : `Show full monthly schedule (${result.schedule.length} months)`}
          </button>

          {showFullSchedule && (
            <div className="table-wrap table-scroll">
              <table>
                <caption>Month-by-month amortization</caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">EMI</th>
                    <th scope="col">Principal</th>
                    <th scope="col">Interest</th>
                    <th scope="col">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {result.schedule.map((row) => (
                    <tr key={row.month}>
                      <th scope="row">{row.month}</th>
                      <td>{formatInr(row.payment)}</td>
                      <td>{formatInr(row.principal)}</td>
                      <td>{formatInr(row.interest)}</td>
                      <td>{formatInr(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <footer className="page-footer">
        <p>
          EMI = P · r · (1 + r)<sup>n</sup> / ((1 + r)<sup>n</sup> − 1), where
          r is the monthly interest rate and n is the tenure in months.
          Figures are rounded to the nearest rupee for display and exclude
          fees, taxes and prepayments.
        </p>
      </footer>
    </main>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  slider,
  sliderLabel,
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <input
        type="range"
        aria-label={sliderLabel}
        min={slider.min}
        max={slider.max}
        step={slider.step}
        value={clampToSlider(value, slider)}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p className="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ProportionBar({ principal, interest }) {
  const total = principal + interest;
  const principalPercent = total > 0 ? (principal / total) * 100 : 100;

  return (
    <figure className="proportion">
      <div
        className="proportion-bar"
        role="img"
        aria-label={`Principal is ${principalPercent.toFixed(1)}% of the total payment; interest is ${(100 - principalPercent).toFixed(1)}%.`}
      >
        <span
          className="proportion-principal"
          style={{ width: `${principalPercent}%` }}
        />
        <span
          className="proportion-interest"
          style={{ width: `${100 - principalPercent}%` }}
        />
      </div>
      <figcaption>
        <span>
          <span className="swatch swatch-principal" aria-hidden="true" />
          Principal {principalPercent.toFixed(1)}%
        </span>
        <span>
          <span className="swatch swatch-interest" aria-hidden="true" />
          Interest {(100 - principalPercent).toFixed(1)}%
        </span>
      </figcaption>
    </figure>
  );
}
