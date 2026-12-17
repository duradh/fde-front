import React, { useState } from 'react';
import './roi-calculator.css';

const defaults = {
  pages: 200,
  words: 350,
  wpm: 238,
  clinical: 60,
  volume: 20,
  adoption: 70,
  saved: 25,
  hourly: 46.9,
  ai: 1,
  setup: 30000,
};

const fields = [
  { id: 'pages', label: 'Pages per long request', min: 1, max: 200, unit: 'Prototype limit: 200 pages' },
  { id: 'words', label: 'Estimated words per page', min: 50, max: 1500, unit: 'Assumption; scans and forms vary' },
  { id: 'wpm', label: 'Silent reading speed', min: 50, max: 700, unit: '238 WPM published general non-fiction average' },
  { id: 'clinical', label: 'Clinical interpretation + handling', min: 0, max: 1440, unit: 'Minutes per case · assumption' },
  { id: 'volume', label: 'Long requests per month', min: 0, max: 1000000, unit: 'Requests of this page length' },
  { id: 'adoption', label: 'Share using AI-assisted workflow', min: 0, max: 100, unit: 'Percent · adoption assumption' },
  { id: 'saved', label: 'Review-time reduction', min: 0, max: 90, unit: 'Percent · pilot hypothesis, not measured' },
  { id: 'hourly', label: 'Fully loaded reviewer cost', min: 0, max: 10000, step: 0.1, unit: 'USD/hour · editable local rate' },
  { id: 'ai', label: 'Model/API variable cost per assisted case', min: 0, max: 100000, step: 0.01, unit: 'Placeholder; local OCR infrastructure is separate' },
  { id: 'setup', label: 'One-time implementation cost', min: 0, max: 100000000, unit: 'USD · placeholder estimate' },
];

const format = (value, digits = 1) => Number.isFinite(value)
  ? value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  : '—';
const money = value => `$${format(value, 0)}`;

export default function RoiCalculator() {
  const [values, setValues] = useState(defaults);
  const get = id => Math.max(0, Number(values[id]) || 0);
  const pages = get('pages');
  const words = get('words');
  const readingSpeed = Math.max(1, get('wpm'));
  const clinical = get('clinical');
  const volume = get('volume');
  const adoption = get('adoption') / 100;
  const reduction = get('saved') / 100;
  const hourlyCost = get('hourly');
  const aiCost = get('ai');
  const setupCost = get('setup');
  const readingMinutes = pages * words / readingSpeed;
  const baselineMinutes = readingMinutes + clinical;
  const savedMinutes = baselineMinutes * reduction;
  const eligibleCases = volume * adoption;
  const monthlyHours = eligibleCases * savedMinutes / 60;
  const monthlyCapacity = monthlyHours * hourlyCost;
  const monthlyAiCost = eligibleCases * aiCost;
  const monthlyNet = monthlyCapacity - monthlyAiCost;
  const remainingMinutes = baselineMinutes - savedMinutes;
  const paybackMonths = monthlyNet > 0 ? setupCost / monthlyNet : Infinity;
  const metrics = [
    { label: 'Raw reading time', value: `${format(readingMinutes / 60, 2)} h`, detail: 'Text only; no clinical reasoning' },
    { label: 'Manual review scenario', value: `${format(baselineMinutes / 60, 2)} h`, detail: 'Reading + your handling input' },
    { label: 'Potential time released / case', value: `${format(savedMinutes, 0)} min`, detail: 'At selected reduction assumption' },
    { label: 'Potential monthly hours released', value: `${format(monthlyHours, 1)} h`, detail: 'Adjusted for adoption assumption' },
    { label: 'Monthly capacity value', value: money(monthlyCapacity), detail: 'Not automatically cash savings' },
    { label: 'After AI variable cost', value: money(monthlyNet), detail: 'Before implementation and fixed costs' },
    { label: 'Scenario payback', value: Number.isFinite(paybackMonths) ? `${format(paybackMonths, 1)} mo` : '—', detail: 'Only if capacity is monetized' },
  ];
  const sensitivity = [10, 25, 40].map(percent => {
    const hours = eligibleCases * baselineMinutes * (percent / 100) / 60;
    const capacity = hours * hourlyCost;
    return { percent, hours, capacity, net: capacity - monthlyAiCost };
  });

  return <section className="roi-calculator" aria-label="Interactive ROI scenario calculator">
    <div className="roi-grid">
      <section className="roi-card">
        <h2>Set your scenario</h2>
        <p className="roi-hint">Defaults are illustrative. Replace them with local observed data.</p>
        <div className="roi-fields">
          {fields.map(field => <div className="roi-field" key={field.id}>
            <label htmlFor={`roi-${field.id}`}>{field.label}</label>
            <input
              id={`roi-${field.id}`}
              type="number"
              min={field.min}
              max={field.max}
              step={field.step || 1}
              value={values[field.id]}
              onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}
            />
            <span>{field.unit}</span>
          </div>)}
        </div>
        <div className="roi-assumptions"><b>Baseline formula:</b> (pages × words/page ÷ WPM) + clinical interpretation/handling minutes. Reading speed is general English reading, not measured clinical review speed; saved time is a scenario assumption.</div>
        <div className="roi-actions"><button type="button" onClick={() => setValues(defaults)}>Reset example assumptions</button></div>
      </section>

      <section className="roi-card">
        <div className="roi-results-head">
          <div><h2>Scenario output</h2><p className="roi-hint">Updates immediately when you edit an assumption.</p></div>
          <span className="roi-status">Projected · not observed</span>
        </div>
        <div className="roi-metrics" aria-live="polite">
          {metrics.map(metric => <article className="roi-metric" key={metric.label}>
            <span className="roi-label">{metric.label}</span>
            <output>{metric.value}</output>
            <span className="roi-detail">{metric.detail}</span>
          </article>)}
        </div>
        <div className="roi-scenario">
          <h3>Time-saving sensitivity</h3>
          <p className="roi-hint">Illustrative 10% / 25% / 40% reductions. None is a measured Copilot result.</p>
          <div className="roi-table-wrap">
            <table>
              <thead><tr><th>Assumed reduction</th><th>Hours released / month</th><th>Capacity value / month</th><th>After variable AI cost</th></tr></thead>
              <tbody>{sensitivity.map(row => <tr key={row.percent}>
                <td>{row.percent}% {row.percent === get('saved') ? '(selected)' : ''}</td>
                <td>{format(row.hours, 1)} h</td>
                <td>{money(row.capacity)}</td>
                <td>{money(row.net)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="roi-assumptions">
          {Number.isFinite(paybackMonths)
            ? `Scenario payback: ${format(paybackMonths, 1)} months (${money(setupCost)} setup ÷ ${money(monthlyNet)} monthly capacity value after per-case AI cost). This is not cash payback unless capacity is monetized; fixed infrastructure, support, quality review, and operations are excluded.`
            : 'Scenario payback unavailable: modeled monthly contribution is zero or negative. Add measured costs and benefits before interpreting.'}
        </div>
      </section>
    </div>
  </section>;
}
