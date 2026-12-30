import { bridgeBreaks } from './calculators.js';
import { BANK_HOLIDAYS_2027 as data } from './bank-holidays-data.js';

const byId = id => document.getElementById(id);
const nation = byId('nation');
const budget = byId('budget');
const dates = (iso, opts) => new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const short = { day:'numeric', month:'short' };
const shortDay = { ...short, weekday:'short' };
const full = { ...short, year:'numeric' };
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

function refresh() {
  const { holidays, lookAhead } = data.nations[nation.value];
  const label = nation.selectedOptions[0].textContent;
  byId('dates-heading').textContent = `Official dates · ${label}`;
  byId('holiday-count').textContent = holidays.length;
  byId('holiday-rows').replaceChildren(...holidays.map(([iso, name, substitute]) => {
    const row = element('tr');
    const head = element('th');
    head.scope = 'row';
    const time = element('time', dates(iso, short));
    time.dateTime = iso;
    head.append(time);
    const holiday = element('td', name);
    if (substitute) holiday.append(' ', element('span', 'Substitute day', 'substitute'));
    row.append(head, element('td', dates(iso, {weekday:'long'})), holiday);
    return row;
  }));
  const options = bridgeBreaks({ year:data.year, holidays, lookAhead, budget:Number(budget.value) });
  byId('break-cards').replaceChildren(...options.map(({ start, end, leave, totalDays }, i) => {
    const li = element('li', null, 'break-card');
    const stamp = element('div', null, 'break-stamp');
    stamp.append(element('span', `OPTION 0${i+1}`), element('strong', totalDays), element('span', 'days off'));
    const details = element('div');
    details.append(element('strong', `${dates(start, full)} – ${dates(end, full)}`), element('p', `Book these days: ${leave.map(iso => dates(iso, shortDay)).join(', ')}.`));
    li.append(stamp, details);
    return li;
  }));
  byId('bank-announcement').textContent = `${label}: ${holidays.length} bank holidays in 2027. ${options.length} suggested breaks.${options.length ? ` Longest: ${options[0].totalDays} days off.` : ''}`;
}
nation.addEventListener('change', refresh);
budget.addEventListener('change', refresh);
document.querySelector('[data-print]').addEventListener('click', () => window.print());
refresh();
