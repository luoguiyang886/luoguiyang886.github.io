const DAY = 86_400_000;
export const STATUTORY_WEEKS = 5.6;
export const STATUTORY_CAP = 28;

export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / DAY : null;
}

export const dateKey = day => new Date(day * DAY).toISOString().slice(0, 10);
const empty = value => value === '' || value == null;
const number = value => typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;

export function entitlement({ daysPerWeek, weeklyHours }) {
  const days = number(daysPerWeek);
  const hours = empty(weeklyHours) ? null : number(weeklyHours);
  const errors = {};
  if (!Number.isFinite(days) || days < 1 || days > 7) errors.daysPerWeek = 'Enter between 1 and 7 days per week.';
  if (hours !== null && (!Number.isFinite(hours) || hours <= 0 || hours > 168)) errors.weeklyHours = 'Enter more than 0 and no more than 168 hours, or leave this blank.';
  if (Object.keys(errors).length) return { errors };
  // Keep the statutory values stable at decimal boundaries, including the planning ceiling.
  const uncappedDays = Number((days * STATUTORY_WEEKS).toFixed(12));
  const annualDays = Math.min(STATUTORY_CAP, uncappedDays);
  const dailyHours = hours === null ? null : hours / days;
  return { errors, days, annualDays, dailyHours, annualHours: dailyHours === null ? null : annualDays * dailyHours, weeks: STATUTORY_WEEKS, capped: uncappedDays > STATUTORY_CAP, planningDays: Math.ceil(annualDays) };
}

export const defaultLeaveYearStart = year => `${String(year).padStart(4, '0')}-01-01`;

export function leaveYear(start) {
  const first = parseDate(start);
  if (first === null || start.slice(0, 4) === '9999') return null;
  const anniversary = new Date(first * DAY);
  // For a 29 February start, the following non-leap anniversary is 1 March.
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  const last = anniversary.getTime() / DAY - 1;
  return { first, last, end: dateKey(last), totalDays: last - first + 1 };
}

export function annualLeave(input) {
  const base = entitlement(input);
  const errors = { ...base.errors };
  const year = leaveYear(input.leaveYearStart);
  if (!year) errors.leaveYearStart = 'Enter a valid leave year start date before the year 9999.';
  const start = empty(input.employmentStart) ? null : parseDate(input.employmentStart);
  const end = empty(input.employmentEnd) ? null : parseDate(input.employmentEnd);
  if (!empty(input.employmentStart) && start === null) errors.employmentStart = 'Enter a valid employment start date.';
  if (!empty(input.employmentEnd) && end === null) errors.employmentEnd = 'Enter a valid employment end date.';
  if (start !== null && end !== null && end < start) errors.employmentEnd = 'Employment end date must be on or after employment start date.';
  const taken = number(input.taken);
  if (!Number.isFinite(taken) || taken < 0) errors.taken = 'Enter 0 or more days of holiday already taken.';
  if (Object.keys(errors).length) return { errors };
  const eligibleDays = Math.max(0, Math.min(year.last, end ?? year.last) - Math.max(year.first, start ?? year.first) + 1);
  const leaveDays = base.annualDays * eligibleDays / year.totalDays;
  const balance = Number((leaveDays - taken).toFixed(12));
  return { ...base, taken, leaveDays, balance, leaveHours: base.dailyHours === null ? null : leaveDays * base.dailyHours, year, eligibleDays, proRated: eligibleDays !== year.totalDays, planningDays: Math.ceil(leaveDays), warning: balance < 0 ? 'Holiday taken exceeds the estimated allowance for this leave year.' : '' };
}

const weekday = day => ((day + 4) % 7 + 7) % 7;
const weekend = day => weekday(day) === 0 || weekday(day) === 6;

export function bridgeBreaks({ year, holidays, lookAhead, budget }) {
  if (!Number.isInteger(budget) || budget < 1 || budget > 5) throw new RangeError('Choose between 1 and 5 leave days.');
  const first = parseDate(`${year}-01-01`);
  const last = parseDate(`${year}-12-31`);
  const limit = parseDate(`${year + 1}-01-09`);
  const bank = new Set([...holidays, ...lookAhead].map(([date]) => parseDate(date)));
  const off = day => weekend(day) || bank.has(day);
  const work = [];
  for (let day = first; day <= last; day++) if (!off(day)) work.push(day);
  const candidates = [];
  for (let index = 0; index + budget <= work.length; index++) {
    const leave = work.slice(index, index + budget);
    let start = leave[0], end = leave.at(-1);
    while (start > first && off(start - 1)) start--;
    while (end < limit && off(end + 1)) end++;
    const anchors = [...bank].filter(day => day >= start && day <= end);
    if (!anchors.length) continue;
    candidates.push({ start, end, leave, totalDays: end - start + 1, followsHoliday: anchors.some(day => day < leave[0]) });
  }
  // Prefer dates after a bank holiday when outcomes tie. Keep the options non-overlapping.
  candidates.sort((a, b) => b.totalDays - a.totalDays || Number(b.followsHoliday) - Number(a.followsHoliday) || a.start - b.start);
  const picked = [];
  for (const candidate of candidates) {
    if (picked.some(p => candidate.start <= p.end && candidate.end >= p.start)) continue;
    picked.push(candidate);
    if (picked.length === 3) break;
  }
  return picked.map(({start, end, leave, totalDays}) => ({ start: dateKey(start), end: dateKey(end), leave: leave.map(dateKey), totalDays }));
}

export const ROLLED_UP_RATE = 0.1207;
export const SSP_WEEKLY_RATE = 123.25;
export const SSP_MAX_WEEKS = 28;
export const SMP_STANDARD_RATE = 194.32;
export const SMP_LEL = 129;
export const SMP_FIRST_WEEKS = 6;
export const SMP_REMAINING_WEEKS = 33;
export const SMP_MAX_WEEKS = 39;

const round2 = value => Math.round(Number((value * 100).toPrecision(15))) / 100;
const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const positivePay = value => Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER / 100_000;

export function holidayPay({ mode = 'regular', weeklyPay, daysPerWeek, leaveDays, totalPay, paidWeeks, avgDaysPerWeek, avgLeaveDays, payInPeriod, hoursWorked }) {
  const errors = {};
  if (mode === 'regular') {
    const weekly = number(weeklyPay), days = number(daysPerWeek), leave = number(leaveDays);
    if (!positivePay(weekly)) errors.weeklyPay = 'Enter a positive weekly pay amount within the supported range.';
    if (!within(days, 1, 7)) errors.daysPerWeek = 'Enter between 1 and 7 working days per week.';
    if (!within(leave, 0, 365)) errors.leaveDays = 'Enter between 0 and 365 days of leave.';
    if (Object.keys(errors).length) return { errors };
    const dailyPay = weekly / days;
    return { errors, mode, weeklyPay:weekly, dailyPay, pay:dailyPay * leave, weeksOfLeave:leave / days };
  }
  if (mode === 'average') {
    const gross = number(totalPay), weeks = number(paidWeeks);
    const days = number(avgDaysPerWeek), leave = number(avgLeaveDays);
    if (!positivePay(gross)) errors.totalPay = 'Enter positive total gross pay within the supported range.';
    if (!Number.isInteger(weeks) || !within(weeks, 1, 52)) errors.paidWeeks = 'Enter a whole number from 1 to 52 for complete paid weeks only.';
    if (!within(days, 1, 7)) errors.avgDaysPerWeek = 'Enter between 1 and 7 average working days per week.';
    if (!within(leave, 0, 365)) errors.avgLeaveDays = 'Enter between 0 and 365 days of leave.';
    if (Object.keys(errors).length) return { errors };
    const averageWeeklyPay = gross / weeks;
    const dailyPay = averageWeeklyPay / days;
    return { errors, mode, averageWeeklyPay, dailyPay, pay:dailyPay * leave, weeksOfLeave:leave / days };
  }
  if (mode === 'irregular') {
    const period = number(payInPeriod), hours = empty(hoursWorked) ? null : number(hoursWorked);
    if (!positivePay(period)) errors.payInPeriod = 'Enter a positive gross pay amount within the supported range.';
    if (hours !== null && !within(hours, 0, Number.MAX_SAFE_INTEGER / 100)) errors.hoursWorked = 'Enter 0 or more hours within the supported range, or leave this blank.';
    if (Object.keys(errors).length) return { errors };
    return { errors, mode, rolledUpPay:round2(period * ROLLED_UP_RATE), holidayHours:hours === null ? null : round2(hours * ROLLED_UP_RATE) };
  }
  return { errors:{ mode:'Choose fixed weekly pay, the 52-week average or rolled-up holiday pay.' } };
}

export function sickPay({ averageWeeklyEarnings, qualifyingDaysPerWeek, daysOffSick, daysAlreadyPaid }) {
  const errors = {};
  const awe = number(averageWeeklyEarnings), days = number(qualifyingDaysPerWeek), sick = number(daysOffSick);
  const paid = empty(daysAlreadyPaid) ? 0 : number(daysAlreadyPaid);
  const maxDays = SSP_MAX_WEEKS * 7;
  if (!positivePay(awe)) errors.averageWeeklyEarnings = 'Enter positive average weekly earnings within the supported range.';
  if (!Number.isInteger(days) || !within(days, 1, 7)) errors.qualifyingDaysPerWeek = 'Enter a whole number from 1 to 7.';
  if (!Number.isInteger(sick) || !within(sick, 1, maxDays)) errors.daysOffSick = `Enter a whole number from 1 to ${maxDays}.`;
  if (!Number.isInteger(paid) || !within(paid, 0, maxDays)) errors.daysAlreadyPaid = `Enter a whole number from 0 to ${maxDays}, or leave this blank.`;
  if (Object.keys(errors).length) return { errors };
  const weeklyRate = Math.min(SSP_WEEKLY_RATE, 0.8 * awe);
  const dailyRate = weeklyRate / days;
  const maxQualifyingDays = SSP_MAX_WEEKS * days;
  const payableDays = Math.min(sick, Math.max(0, maxQualifyingDays - paid));
  const remainingDays = Math.max(0, maxQualifyingDays - paid - payableDays);
  const capped = payableDays < sick;
  const warning = payableDays === 0 ? 'The 28-week SSP limit has already been reached for these linked periods.' : capped ? 'Some days exceed the 28-week SSP limit and are excluded.' : '';
  return { errors, weeklyRate, dailyRate, maxQualifyingDays, payableDays, total:round2(payableDays * dailyRate), capped, remainingDays, warning };
}

export function maternityPay({ averageWeeklyEarnings }) {
  const awe = number(averageWeeklyEarnings);
  const errors = {};
  if (!positivePay(awe)) return { errors:{ averageWeeklyEarnings:'Enter positive average weekly earnings within the supported range.' } };
  const eligible = awe >= SMP_LEL; // Earnings test only; employment and evidence checks are separate.
  const firstWeekly = 0.9 * awe;
  const laterWeekly = eligible ? Math.min(SMP_STANDARD_RATE, firstWeekly) : 0;
  const firstSixTotal = eligible ? round2(SMP_FIRST_WEEKS * firstWeekly) : 0;
  const laterTotal = round2(SMP_REMAINING_WEEKS * laterWeekly);
  const warning = eligible ? '' : 'Earnings are below the £129 weekly threshold. Check whether you can claim Maternity Allowance.';
  return { errors, awe, eligible, firstWeekly, laterWeekly, firstSixTotal, laterTotal, total:round2(firstSixTotal + laterTotal), belowThreshold:!eligible, shortfall:Math.max(0, SMP_LEL - awe), warning };
}

export function proRataHoliday({ daysPerWeek, fullTimeDays = 5, fullTimeLeaveDays = 28 }) {
  const errors = {};
  const days = number(daysPerWeek), fullDays = number(fullTimeDays), fullLeave = number(fullTimeLeaveDays);
  if (!within(days, 1, 7)) errors.daysPerWeek = 'Enter between 1 and 7 working days per week.';
  if (!within(fullDays, 1, 7)) errors.fullTimeDays = 'Enter between 1 and 7 working days in the comparator week.';
  if (!within(fullLeave, 0, 365)) errors.fullTimeLeaveDays = 'Enter between 0 and 365 days of full-time leave.';
  if (Object.keys(errors).length) return { errors };
  const { annualDays:statutoryDays, capped:statutoryCapped } = entitlement({ daysPerWeek:days });
  const comparatorMinimum = entitlement({ daysPerWeek:fullDays }).annualDays;
  const ratio = days / fullDays;
  const contractDays = Number((fullLeave * ratio).toFixed(12));
  // Below-minimum inputs can be compared but cannot supply a contractual estimate. Do not
  // extrapolate a part-time policy above the comparator's working week.
  const belowMinimum = fullLeave < comparatorMinimum;
  const usedContract = !statutoryCapped && !belowMinimum && ratio <= 1 && contractDays > statutoryDays;
  const entitlementDays = usedContract ? contractDays : statutoryDays;
  const warning = [
    belowMinimum ? 'The full-time allowance entered is below the statutory minimum for that working week. Check whether bank holidays are separate.' : '',
    ratio > 1 ? 'Your week is longer than the comparator week. Check your contract; only the statutory estimate is applied.' : '',
    statutoryCapped && !belowMinimum && ratio <= 1 && contractDays > statutoryDays ? 'The main result shows the statutory cap only for this working week. The contract may give more; confirm the higher figure with your employer.' : '',
  ].filter(Boolean).join(' ');
  return { errors, statutoryDays, statutoryCapped, ratio, contractDays, entitlementDays, usedContract, weeklyEquivalent:entitlementDays / days, comparatorMinimum, belowMinimum, warning };
}
