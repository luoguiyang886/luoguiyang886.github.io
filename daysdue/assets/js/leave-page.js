import { annualLeave, entitlement, dateKey, defaultLeaveYearStart, leaveYear } from './calculators.js';

const byId = id => document.getElementById(id);
const form = byId('calculator');
const yearStart = byId('leaveYearStart');
const annual = Boolean(yearStart);
const currentLeaveYearStart = () => defaultLeaveYearStart(new Date().getFullYear());
const fields = [...form.querySelectorAll('input')];
const number = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const fmt = value => number.format(value);
const show = (id, text) => { byId(id).textContent = text; };
const day = new Intl.DateTimeFormat('en-GB', { day:'numeric',month:'short',year:'numeric',timeZone:'UTC' });
const date = value => day.format(new Date(`${value}T00:00:00Z`));
const print = document.querySelector('[data-print]');
const decimal = (value, unit) => value === null ? '—' : `${fmt(value)} ${unit}`;

function refresh(focusError = false) {
  const values = Object.fromEntries(fields.map(f => [f.id, f.value]));
  const result = annual ? annualLeave(values) : entitlement(values);
  const errors = result.errors;
  if (annual) {
    const y = leaveYear(values.leaveYearStart);
    show('leaveYearEnd', y ? date(y.end) : '—');
  }
  for (const field of fields) {
    if (field.validity.badInput && !errors[field.id]) errors[field.id] = field.type === 'date' ? 'Enter a complete, valid date or leave this blank.' : 'Enter a valid number.';
    const error = byId(`${field.id}-error`);
    const message = errors[field.id];
    field.setAttribute('aria-invalid', String(Boolean(message)));
    error.textContent = message || '';
    error.hidden = !message;
  }
  const invalid = fields.find(f => errors[f.id]);
  byId('ticket-data').hidden = Boolean(invalid);
  byId('ticket-empty').hidden = !invalid;
  print.disabled = Boolean(invalid);
  if (invalid) {
    show('announcement', `Check ${form.querySelector(`label[for="${invalid.id}"]`).textContent}. ${errors[invalid.id]}`);
    if (focusError) invalid.focus();
    return;
  }
  const basis = `${fmt(result.days).replace(/\.0$/, '')} ${result.days === 1 ? 'day' : 'days'} × 5.6`;
  const formula = result.capped ? `${basis} → 28.0 days (statutory cap)` : `${basis} = ${fmt(result.annualDays)} days`;
  show('resultPrimary', fmt(annual ? result.balance : result.annualDays));
  show('resultHours', decimal(result.annualHours, 'hrs'));
  show('resultPlanning', `${result.planningDays} ${result.planningDays === 1 ? 'day' : 'days'}`);
  if (annual) {
    show('resultPeriod', `${date(dateKey(result.year.first))} – ${date(result.year.end)}`);
    show('resultAnnual', decimal(result.annualDays, 'days'));
    show('resultInYear', decimal(result.leaveDays, 'days'));
    show('resultTaken', decimal(result.taken, 'days'));
    show('resultInHours', decimal(result.leaveHours, 'hrs'));
    show('resultFormula', `${formula}${result.proRated ? `; ${fmt(result.annualDays)} × ${result.eligibleDays} / ${result.year.totalDays} = ${fmt(result.leaveDays)} days` : ''}`);
    show('resultNotes', result.proRated ? 'Estimate — your employer may use monthly accrual or another contractual method. Planning figure is rounded up to the nearest whole day.' : 'Statutory basis: 5.6 weeks, capped at 28 days. Planning figure is rounded up to the nearest whole day.');
    show('resultWarning', result.warning);
    byId('resultWarning').hidden = !result.warning;
    show('announcement', `${fmt(result.balance)} days left. ${fmt(result.leaveDays)} days estimated for this leave year. ${result.warning}`);
  } else {
    show('resultFormula', formula);
    show('resultDaily', decimal(result.dailyHours, 'hrs'));
    show('resultNotes', result.capped ? 'The 28-day cap applies; this can cover fewer than 5.6 of your working weeks. Planning figure is rounded up to the nearest whole day.' : 'The statutory cap is 28 days. Planning figure is rounded up to the nearest whole day.');
    show('announcement', `${fmt(result.annualDays)} days a year.${result.annualHours === null ? '' : ` ${fmt(result.annualHours)} hours.`}`);
  }
}
form.addEventListener('input', () => refresh());
form.addEventListener('submit', event => { event.preventDefault(); refresh(true); });
form.addEventListener('reset', () => {
  if (yearStart) yearStart.defaultValue = currentLeaveYearStart();
  setTimeout(refresh, 0);
});
print.addEventListener('click', () => window.print());
if (yearStart && yearStart.value === yearStart.defaultValue && !yearStart.validity.badInput) {
  yearStart.value = currentLeaveYearStart();
}
refresh();
