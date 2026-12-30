export function mountPayTool(calculate, makeTicket) {
  const byId = id => document.getElementById(id);
  const form = byId('calculator');
  const print = document.querySelector('[data-print]');
  const fields = Array.from(form.querySelectorAll('input, select'));
  const mode = byId('mode');
  const groups = Array.from(form.querySelectorAll('[data-mode]'));
  const text = (id, value) => {
    const node = byId(id);
    if (node.textContent !== value) node.textContent = value;
  };

  function refresh(focusError = false) {
    for (const group of groups) {
      group.hidden = group.dataset.mode !== mode.value;
      group.disabled = group.hidden;
    }
    const active = fields.filter(field => !field.matches(':disabled'));
    const values = Object.fromEntries(active.map(field => [field.id, field.value]));
    const result = calculate(values);
    for (const field of fields) {
      const error = byId(`${field.id}-error`);
      const live = active.includes(field);
      const message = live ? (result.errors[field.id] || (field.validity.badInput ? 'Enter a valid number.' : '')) : '';
      if (message) result.errors[field.id] = message;
      field.setAttribute('aria-invalid', String(Boolean(message)));
      error.textContent = message;
      error.hidden = !message;
    }
    const invalid = active.find(field => result.errors[field.id]);
    byId('ticket-data').hidden = Boolean(invalid);
    byId('ticket-empty').hidden = !invalid;
    print.disabled = Boolean(invalid);
    if (invalid) {
      text('quickResult', 'Check highlighted fields');
      text('announcement', `${invalid.labels[0].textContent}: ${result.errors[invalid.id]}`);
      if (focusError) invalid.focus();
      return;
    }
    const view = makeTicket(result, values);
    text('resultPrimary', view.primary);
    text('resultUnit', view.unit);
    text('resultPeriod', view.period);
    text('resultFormula', view.formula);
    text('resultNotes', view.notes);
    for (let index = 0; index < 5; index++) {
      const cell = view.cells[index];
      byId(`resultCell${index}`).hidden = !cell;
      text(`resultLabel${index}`, cell ? cell[0] : '');
      text(`resultValue${index}`, cell ? cell[1] : '');
    }
    text('resultWarning', view.warning || '');
    byId('resultWarning').hidden = !view.warning;
    text('quickResult', view.primary);
    text('announcement', `${view.primary} ${view.unit}. ${view.warning || ''}`);
  }

  form.addEventListener('input', () => refresh());
  form.addEventListener('change', () => refresh());
  form.addEventListener('submit', event => { event.preventDefault(); refresh(true); });
  form.addEventListener('reset', () => setTimeout(refresh, 0));
  print.addEventListener('click', () => window.print());
  refresh();
}
