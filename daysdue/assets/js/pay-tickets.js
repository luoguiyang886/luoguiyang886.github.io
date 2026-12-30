import { ROLLED_UP_RATE, SSP_WEEKLY_RATE, SMP_STANDARD_RATE, SMP_MAX_WEEKS, STATUTORY_WEEKS } from './calculators.js';

const pounds = new Intl.NumberFormat('en-GB', { style:'currency', currency:'GBP' });
const decimal = new Intl.NumberFormat('en-GB', { minimumFractionDigits:1, maximumFractionDigits:2 });
const compact = new Intl.NumberFormat('en-GB', { maximumFractionDigits:2 });
const money = value => pounds.format(value);
const num = value => decimal.format(value);
const count = value => compact.format(value);

export function holidayPayTicket(result, values) {
  if (result.mode === 'irregular') {
    const rate = `${count(ROLLED_UP_RATE * 100)}%`;
    return {
      primary:money(result.rolledUpPay), unit:'gross holiday pay', period:'Rolled-up pay · this pay period',
      cells:[['Gross pay in period',money(Number(values.payInPeriod))], ['Rolled-up rate',rate], ['Indicative accrued hours',result.holidayHours === null ? '—' : `${num(result.holidayHours)} hrs`]],
      formula:`${money(Number(values.payInPeriod))} × ${rate} = ${money(result.rolledUpPay)}`,
      notes:'For eligible irregular-hours or part-year workers in Great Britain if their employer uses rolled-up pay. Holiday pay must appear separately on the payslip.',
    };
  }
  if (result.mode === 'average') {
    const weeks = Number(values.paidWeeks);
    return {
      primary:money(result.pay), unit:'gross holiday pay', period:'52-week method · paid weeks only',
      cells:[['Average weekly pay',money(result.averageWeeklyPay)],['Average daily pay',money(result.dailyPay)],['Weeks of leave',`${num(result.weeksOfLeave)} weeks`],['Complete paid weeks',count(weeks)]],
      formula:`${money(Number(values.totalPay))} ÷ ${weeks} paid ${weeks === 1 ? 'week' : 'weeks'} × (${count(Number(values.avgLeaveDays))} ÷ ${count(Number(values.avgDaysPerWeek))}) = ${money(result.pay)}`,
      notes:'For eligible irregular-hours or part-year workers in Great Britain paid when they take leave. The total uses the unrounded average. Confirm the reference period and the way part-weeks are valued with payroll.',
    };
  }
  return {
    primary:money(result.pay), unit:'gross holiday pay', period:'Fixed weekly pay · one pay rate',
    cells:[['Weekly pay',money(result.weeklyPay)],['Average daily pay',money(result.dailyPay)],['Weeks of leave',`${num(result.weeksOfLeave)} weeks`]],
    formula:`${money(result.weeklyPay)} ÷ ${count(Number(values.daysPerWeek))} working days × ${count(Number(values.leaveDays))} leave days = ${money(result.pay)}`,
    notes:'Uses one rate for all the days entered. If your pay varies or different rates apply to your leave, check the guide below.',
  };
}

export function sickPayTicket(result, values) {
  return {
    primary:money(result.total), unit:'gross SSP estimate', period:'2026/27 · qualifying days only',
    cells:[['Weekly rate',money(result.weeklyRate)],['Daily rate',money(result.dailyRate)],['Days payable',`${result.payableDays} of ${values.daysOffSick}`],['Days left after this spell',`${result.remainingDays} of ${result.maxQualifyingDays}`]],
    formula:`${money(result.weeklyRate)} ÷ ${Number(values.qualifyingDaysPerWeek)} × ${result.payableDays} payable days = ${money(result.total)}`,
    notes:`Uses the lower of ${money(SSP_WEEKLY_RATE)} or 80% of average weekly earnings. Total uses the unrounded daily rate.`, warning:result.warning,
  };
}

export function maternityPayTicket(result) {
  const payable = value => result.eligible ? money(value) : '—';
  return {
    primary:money(result.total), unit:'gross SMP estimate', period:`2026/27 · up to ${SMP_MAX_WEEKS} weeks`,
    cells:[['Weeks 1–6 · weekly',payable(result.firstWeekly)],['Weeks 1–6 · total',payable(result.firstSixTotal)],['Weeks 7–39 · weekly',payable(result.laterWeekly)],['Weeks 7–39 · total',payable(result.laterTotal)],['Weeks 40–52','No SMP']],
    formula:result.eligible ? `${money(result.firstSixTotal)} + ${money(result.laterTotal)} = ${money(result.total)}` : `Weekly earnings are ${money(result.shortfall)} below the threshold.`,
    notes:`First six weeks at 90%. Next 33 at ${money(SMP_STANDARD_RATE)} or 90%, whichever is lower. Employment and notice rules also apply.`, warning:result.warning,
  };
}

export function proRataTicket(result, values) {
  const days = Number(values.daysPerWeek);
  const statutory = `${count(days)} × ${STATUTORY_WEEKS}`;
  const amount = num(result.entitlementDays);
  const matches = !result.belowMinimum && result.contractDays === result.statutoryDays;
  let formula;
  if (result.usedContract) {
    formula = `${count(Number(values.fullTimeLeaveDays))} × (${count(days)} ÷ ${count(Number(values.fullTimeDays))}) = ${amount} days (contract figure used)`;
  } else if (result.statutoryCapped) {
    formula = `${statutory} = ${num(days * STATUTORY_WEEKS)} → capped at ${count(result.statutoryDays)} days (statutory cap applies)`;
  } else {
    formula = `${statutory} = ${amount} days (${matches ? 'contract matches statutory' : 'statutory minimum applies'})`;
  }
  const explanation = result.contractDays < result.statutoryDays ? `The contract comparison is ${num(result.contractDays)} days, below the statutory minimum, so it is not used. ` : '';
  return {
    primary:amount, unit:'days a year', period:'Full leave year · regular working pattern',
    cells:[['Statutory minimum',`${num(result.statutoryDays)} days`],['Contract comparison',`${num(result.contractDays)} days`],['Share of comparator week',`${count(result.ratio * 100)}%`],['Equivalent working weeks',`${num(result.weeklyEquivalent)} weeks`]],
    formula,
    notes:`${explanation}The contract comparison assumes the same policy and day lengths. Check whether the allowance you enter includes bank holidays.`, warning:result.warning,
  };
}
