import { agenda, change, day, dateLabel, state, uid } from '../student.js';
import { el, field, link, row } from '../ui.js';
import {
  action,
  feedback,
  form,
  go,
  missing,
  open,
  panel,
  prefill,
  toolbar
} from '../forms.js';
import { download } from './files.js';

const editable = {
  tasks: {
    name: 'task',
    title: 'New task',
    defaults: {
      title: '',
      date: '',
      time: '17:00',
      priority: 'Normal',
      notes: ''
    }
  },
  events: {
    name: 'event',
    title: 'New event',
    defaults: { title: '', date: '', time: '15:00', end: '16:00', location: '' }
  },
  notes: {
    name: 'note',
    title: 'New note',
    defaults: { title: '', course: '', body: '' }
  }
};
const calendars = { events: 'agenda', tasks: 'tasks', notes: 'notes' };

export function recordEditor(type, id, refresh) {
  const path = calendars[type],
    config = editable[type];
  const current = state()[type].find((r) => r.id === id);
  if (id !== 'new' && !current) return missing(path);
  const entry = current || {
    ...config.defaults,
    title: prefill('title'),
    course: prefill('course'),
    date: prefill('date') || day()
  };
  const fields = [field('Title', 'title', entry.title)];
  if (type === 'notes') {
    fields.push(
      field('Course or tag', 'course', entry.course, { required: false }),
      field('Note', 'body', entry.body, { type: 'textarea', maxlength: 12000 })
    );
  } else {
    fields.push(
      field(type === 'tasks' ? 'Due date' : 'Date', 'date', entry.date, {
        type: 'date'
      }),
      field(type === 'tasks' ? 'Due time' : 'Start time', 'time', entry.time, {
        type: 'time'
      })
    );
    if (type === 'events')
      fields.push(
        field('End time', 'end', entry.end, { type: 'time' }),
        field('Location', 'location', entry.location, { required: false })
      );
    if (type === 'tasks')
      fields.push(
        field('Priority', 'priority', entry.priority, {
          options: ['Normal', 'High']
        }),
        field('Notes', 'notes', entry.notes, {
          type: 'textarea',
          maxlength: 6000,
          required: false
        })
      );
  }
  const editor = form(
    fields,
    'Save ' + config.name,
    (values) => {
      if (type === 'events' && values.time >= values.end)
        return feedback('End time must follow the start time.');
      change((s) => {
        const item = s[type].find((r) => r.id === id);
        if (item)
          Object.assign(item, values, type === 'notes' ? { date: day() } : {});
        else
          s[type].unshift({
            ...values,
            id: uid(),
            ...(type === 'tasks'
              ? { done: false }
              : type === 'notes'
                ? { date: day() }
                : {})
          });
      });
      go(path);
    },
    path
  );
  panel.append(editor);
  if (current)
    toolbar(
      action('Delete ' + config.name, () => {
        if (confirm('Delete ' + current.title + '?')) {
          change((s) => {
            s[type] = s[type].filter((item) => item.id !== id);
          });
          go(path);
          refresh();
        }
      })
    );
}

export function taskDone(id, done) {
  return change((s) => {
    const item = s.tasks.find((t) => t.id === id);
    if (item) item.done = done;
  });
}

export function records(type, id, refresh) {
  if (id) return recordEditor(type, id, refresh);
  const path = calendars[type],
    config = editable[type];
  const search = el('input', undefined, 'searchbox');
  search.type = 'search';
  search.placeholder = 'Search ' + type;
  search.setAttribute('aria-label', 'Search ' + type);
  const filter = el('select');
  filter.setAttribute('aria-label', 'Task status');
  for (const name of ['Open', 'Completed', 'All'])
    filter.add(new Option(name, name));
  toolbar(
    open(config.title, path + '/new'),
    search,
    ...(type === 'tasks' ? [filter] : [])
  );
  const list = el('div');
  panel.append(list);
  function update() {
    const term = search.value.toLowerCase().trim();
    const visible = state()
      [type].filter((r) =>
        [r.title, r.body, r.course, r.notes].some((v) =>
          v?.toLowerCase().includes(term)
        )
      )
      .filter(
        (r) =>
          type !== 'tasks' ||
          filter.value === 'All' ||
          r.done === (filter.value === 'Completed')
      );
    if (type === 'tasks')
      visible.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    list.replaceChildren();
    if (!visible.length) list.append(el('p', 'No ' + type + ' to show.'));
    for (const r of visible) {
      const status =
        type === 'tasks' && !r.done && r.date < day() ? ' · Overdue' : '';
      const details =
        type === 'tasks'
          ? dateLabel(r.date) + ' at ' + r.time + ' · ' + r.priority + status
          : [r.course, dateLabel(r.date)].filter(Boolean).join(' · ');
      list.append(
        row(
          r.title,
          details,
          open('Open', path + '/' + r.id),
          ...(type === 'tasks'
            ? [
                action(r.done ? 'Reopen' : 'Complete', () => {
                  taskDone(r.id, !r.done);
                  update();
                })
              ]
            : [])
        )
      );
    }
  }
  search.oninput = update;
  filter.onchange = update;
  update();
}

function ics(entries) {
  const escape = (text) =>
    String(text)
      .replaceAll('\\', '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replaceAll(',', '\\,')
      .replaceAll(';', '\\;');
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const dt = (e, t) =>
    e.date.replaceAll('-', '') + 'T' + t.replaceAll(':', '') + '00';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Student Personal Agent//Calendar//EN',
    'CALSCALE:GREGORIAN'
  ];
  const used = new Map();
  for (const e of entries) {
    const key = dt(e, e.time) + '-' + e.link.replaceAll('/', '-');
    const index = used.get(key) || 0;
    used.set(key, index + 1);
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + key + '-' + index + '@spa.local',
      'DTSTAMP:' + stamp,
      'DTSTART:' + dt(e, e.time)
    );
    if (e.end) lines.push('DTEND:' + dt(e, e.end));
    lines.push(
      'SUMMARY:' + escape(e.title),
      'DESCRIPTION:' + escape(e.source || ''),
      'END:VEVENT'
    );
  }
  const encoder = new TextEncoder();
  return lines
    .map((line) => {
      const pieces = [];
      let linePart = '';
      let length = 0;
      for (const char of line) {
        const size = encoder.encode(char).length;
        if (length + size > 75) {
          pieces.push(linePart);
          linePart = ' ';
          length = 1;
        }
        linePart += char;
        length += size;
      }
      return [...pieces, linePart].join('\r\n');
    })
    .concat('END:VCALENDAR', '')
    .join('\r\n');
}
function monthView(id, selection) {
  const current = id === 'month' ? day().slice(0, 7) : id.slice(6);
  const [year, month] = current.split('-').map(Number);
  const first = new Date(year, month - 1, 1),
    last = new Date(year, month, 0).getDate();
  const utcDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const distance = Math.round((utcDay(first) - utcDay(new Date())) / 86400000);
  const events = agenda(state(), last, distance);
  const makeRoute = (delta) =>
    'agenda/month-' + day(0, new Date(year, month - 1 + delta, 1)).slice(0, 7);
  const date =
    selection?.startsWith(current + '-') &&
    Number(selection.slice(-2)) >= 1 &&
    Number(selection.slice(-2)) <= last
      ? selection
      : day().startsWith(current)
        ? day()
        : current + '-01';
  toolbar(
    open('Week view', 'agenda'),
    open('Previous month', makeRoute(-1)),
    open('Next month', makeRoute(1)),
    open('Add event', 'agenda/new'),
    action('Export calendar', () =>
      download('spa-calendar.ics', ics(events), 'text/calendar;charset=utf-8')
    )
  );
  panel.append(
    el(
      'h2',
      first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    )
  );
  const grid = el('div', undefined, 'month-grid');
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (const name of weekdays) grid.append(el('span', name, 'month-weekday'));
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) grid.append(el('span'));
  let selected;
  for (let d = 1; d <= last; d++) {
    const when = current + '-' + String(d).padStart(2, '0');
    const count = events.filter((e) => e.date === when).length;
    const cell = link(String(d), '#' + makeRoute(0) + '/' + when, 'month-cell');
    cell.setAttribute(
      'aria-label',
      dateLabel(when) + ' · ' + count + (count === 1 ? ' event' : ' events')
    );
    if (when === date) {
      cell.setAttribute('aria-current', 'date');
      selected = cell;
    }
    if (count) cell.append(el('span', String(count), 'month-count'));
    grid.append(cell);
  }
  panel.append(grid);
  const heading = el('h3', dateLabel(date));
  heading.className = 'month-day-label';
  panel.append(heading);
  const selectedEvents = events.filter((e) => e.date === date);
  if (!selectedEvents.length)
    panel.append(el('p', 'No events for the selected day.'));
  for (const e of selectedEvents)
    panel.append(row(e.title, e.time + ' · ' + e.source, open('View', e.link)));
  if (selection)
    requestAnimationFrame(() => selected.focus({ preventScroll: true }));
}
export function calendar(id, refresh, selection) {
  if (id === 'month' || /^month-\d{4}-(0[1-9]|1[0-2])$/.test(id || ''))
    return monthView(id, selection);
  if (id && !/^week-?-?\d+$/.test(id))
    return recordEditor('events', id, refresh);
  const index = id ? Math.max(-52, Math.min(52, Number(id.slice(4)))) : 0;
  const offset = index * 7;
  const events = agenda(state(), 7, offset);
  toolbar(
    open('Previous week', 'agenda/week' + (index - 1)),
    open('This week', 'agenda'),
    open('Month view', 'agenda/month'),
    open('Next week', 'agenda/week' + (index + 1)),
    open('Add event', 'agenda/new'),
    action('Export calendar', () =>
      download('spa-calendar.ics', ics(events), 'text/calendar;charset=utf-8')
    )
  );
  panel.append(
    el(
      'p',
      dateLabel(day(offset)) + ' – ' + dateLabel(day(offset + 6)),
      'view-date'
    )
  );
  for (let n = 0; n < 7; n++) {
    const when = day(offset + n),
      section = el('section', undefined, 'calendar-day');
    const items = events.filter((e) => e.date === when);
    section.append(el('h3', dateLabel(when)));
    const list = el('ul');
    for (const e of items) {
      const item = el('li', e.time + (e.end ? '–' + e.end : '') + '  ');
      item.append(link(e.title, '#' + e.link));
      if (e.source) item.append(' · ' + e.source);
      list.append(item);
    }
    section.append(items.length ? list : el('p', 'No events'));
    panel.append(section);
  }
}
