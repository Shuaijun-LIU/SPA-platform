// Common form and navigation helpers for the campus workspace.
import { el, button, link } from './ui.js';
export const panel = document.querySelector('#panel');
export function prefill(field) {
  return new URLSearchParams(location.search).get(field)?.slice(0, 240) || '';
}
export function go(path) {
  if (location.search)
    history.replaceState(null, '', location.pathname + location.hash);
  location.hash = path;
}
export const open = (text, route) => link(text, '#' + route, 'button-link');
export function feedback(text) {
  document.querySelector('#notice').textContent = text;
}
export function form(items, label, save, cancel) {
  const f = el('form');
  const actions = el('div', undefined, 'actions');
  const submit = el('button', label, 'primary');
  submit.type = 'submit';
  actions.append(submit);
  if (cancel) actions.append(open('Back', cancel));
  f.append(...items, actions);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(f));
    for (const input of f.elements) {
      if (!input.name || typeof values[input.name] !== 'string') continue;
      values[input.name] = values[input.name].trim();
      if (input.required && !values[input.name]) {
        feedback(
          'Please complete ' +
            input.closest('label').firstChild.textContent +
            '.'
        );
        input.focus();
        return;
      }
    }
    submit.disabled = true;
    try {
      await save(values);
    } catch (error) {
      feedback(error.message || 'Could not save your changes.');
    } finally {
      submit.disabled = false;
    }
  });
  return f;
}
export function toolbar(...items) {
  const t = el('div', undefined, 'toolbar');
  t.append(...items);
  panel.append(t);
  return t;
}
export function missing(back) {
  panel.append(
    el('p', 'This item is no longer available.'),
    open('Back to list', back)
  );
}
export function action(text, fn) {
  return button(text, async () => {
    try {
      await fn();
    } catch (error) {
      feedback(error.message || 'Could not complete the action.');
    }
  });
}
