import { change, day, dateLabel, state, uid } from '../student.js';
import { el, field, row } from '../ui.js';
import { action, feedback, form, go, open, panel, toolbar } from '../forms.js';
import { attachment, downloadAttachment } from './files.js';

const categories = ['Course materials', 'Receipts', 'Applications', 'Personal'];
export function documents(id, refresh) {
  if (id === 'new') {
    panel.append(
      form(
        [
          field('Document title', 'title', ''),
          field('Category', 'category', categories[0], { options: categories }),
          field('File', 'file', '', { type: 'file' })
        ],
        'Save document',
        async ({ title, category, file }) => {
          const data = await attachment(file);
          if (!data) return feedback('Choose a nonempty file.');
          change((s) => {
            s.files.unshift({
              id: uid(),
              title,
              category,
              file: data,
              date: day()
            });
          });
          go('files');
        },
        'files'
      )
    );
    return;
  }
  if (id) {
    const doc = state().files.find((f) => f.id === id);
    if (!doc) {
      panel.append(
        el('p', 'Document unavailable.'),
        open('All documents', 'files')
      );
      return;
    }
    panel.append(
      el('h2', doc.title),
      el(
        'p',
        doc.category + ' · ' + doc.file.name + ' · ' + dateLabel(doc.date)
      ),
      action('Download', () => downloadAttachment(doc.file)),
      open('All documents', 'files')
    );
    return;
  }
  const search = el('input', undefined, 'searchbox');
  search.type = 'search';
  search.placeholder = 'Search documents';
  search.setAttribute('aria-label', 'Find documents');
  const filter = el('select');
  filter.setAttribute('aria-label', 'Document category');
  for (const value of ['All', ...categories])
    filter.add(new Option(value, value));
  toolbar(open('Add document', 'files/new'), search, filter);
  const list = el('div');
  panel.append(list);
  const s = state();
  const entries = [
    ...s.files,
    ...s.canvas
      .filter((c) => c.submission?.file)
      .map((c) => ({
        title: c.title,
        category: 'Course materials',
        file: c.submission.file,
        date: c.submission.date,
        route: 'canvas/' + c.id
      })),
    ...s.expenses
      .filter((r) => r.file)
      .map((r) => ({ ...r, category: 'Receipts', route: 'expenses/' + r.id })),
    ...s.requests
      .filter((r) => r.file)
      .map((r) => ({
        ...r,
        category: 'Applications',
        route: 'requests/' + r.id
      }))
  ].sort((a, b) => b.date.localeCompare(a.date));
  function update() {
    const matches = entries.filter(
      (r) =>
        (filter.value === 'All' || r.category === filter.value) &&
        (r.title + ' ' + r.file.name)
          .toLowerCase()
          .includes(search.value.trim().toLowerCase())
    );
    list.replaceChildren();
    if (!matches.length) list.append(el('p', 'No documents match this view.'));
    for (const r of matches) {
      const controls = [action('Download', () => downloadAttachment(r.file))];
      if (r.route) controls.push(open('Open record', r.route));
      else
        controls.push(
          action('Remove', () => {
            if (confirm('Remove ' + r.title + ' from Documents?')) {
              change((s) => {
                s.files = s.files.filter((f) => f.id !== r.id);
              });
              refresh();
            }
          })
        );
      list.append(
        row(
          r.title,
          r.category + ' · ' + r.file.name + ' · ' + dateLabel(r.date),
          ...controls
        )
      );
    }
  }
  search.oninput = update;
  filter.onchange = update;
  update();
}

export function findWorkspace(needle, s) {
  const words = needle.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const areas = {
    courses: ['Course', ['code', 'title', 'instructor', 'term']],
    canvas: ['Coursework', ['title', 'course', 'body']],
    tasks: ['Task', ['title', 'notes']],
    notes: ['Note', ['title', 'course', 'body']],
    mail: ['Email', ['subject', 'from', 'body']],
    requests: ['Application', ['title', 'category', 'reason']],
    expenses: ['Expense', ['title', 'category', 'reason']],
    events: ['Event', ['title', 'location']],
    clubs: ['Club', ['title', 'event', 'place']],
    files: ['Document', ['title', 'category']]
  };
  return Object.entries(areas).flatMap(([key, [group, fields]]) =>
    s[key]
      .filter((r) => {
        const haystack = fields
          .map((f) => r[f] || '')
          .join(' ')
          .toLowerCase();
        return words.every((word) => haystack.includes(word));
      })
      .map((r) => ({
        label: r.title || r.subject,
        group,
        route:
          key === 'events'
            ? 'agenda/' + r.id
            : key === 'clubs'
              ? 'clubs/' + r.id
              : key + '/' + r.id
      }))
  );
}
export function workspaceSearch() {
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Search a course, task, note or email';
  search.setAttribute('aria-label', 'Search the workspace');
  panel.append(search);
  const info = el('p');
  info.setAttribute('role', 'status');
  panel.append(info);
  const list = el('div');
  panel.append(list);
  function update() {
    list.replaceChildren();
    const s = state();
    const matches = findWorkspace(search.value, s);
    info.textContent = search.value.trim()
      ? matches.length
        ? matches.length + ' found'
        : 'No matching records.'
      : '';
    for (const r of matches.slice(0, 50))
      list.append(row(r.label, r.group, open('Open', r.route)));
  }
  search.oninput = update;
  search.focus();
  update();
}
