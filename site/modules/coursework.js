import { change, day, dateLabel, notify, state, uid } from '../student.js';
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
import { attachment, downloadAttachment } from './files.js';

function icsDate(value, zone) {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(
    value
  );
  if (!parts || (zone && !parts[7] && parts[4])) return null;
  const [, y, m, d, h, min, sec, utc] = parts;
  const date = y + '-' + m + '-' + d;
  if (new Date(date).toJSON()?.slice(0, 10) !== date) return null;
  if (!h) return { date, time: '23:59' };
  if (Number(h) > 23 || Number(min) > 59 || Number(sec) > 59) return null;
  if (!utc) return { date, time: h + ':' + min };
  const local = new Date(date + 'T' + h + ':' + min + ':' + sec + 'Z');
  return { date: day(0, local), time: local.toTimeString().slice(0, 5) };
}
export function readCalendar(raw, course) {
  const decoded = raw.replace(/\r?\n[ \t]/g, '');
  if (!/^BEGIN:VCALENDAR\r?$/m.test(decoded))
    throw new Error('Choose an iCalendar (.ics) file.');
  const unescape = (value) =>
    value.replace(/\\([nN,;\\])/g, (_, c) =>
      c.toLowerCase() === 'n' ? '\n' : c
    );
  let skipped = 0;
  const rows = [];
  for (const [, block] of decoded.matchAll(
    /^BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT\r?$/gm
  )) {
    const props = new Map();
    for (const line of block.split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const [key, ...params] = line.slice(0, colon).split(';');
      props.set(key, {
        value: line.slice(colon + 1),
        zone: params.find((x) => x.startsWith('TZID='))
      });
    }
    const title = unescape(props.get('SUMMARY')?.value || '')
      .trim()
      .slice(0, 240);
    const begin = props.get('DTSTART');
    const start = begin && icsDate(begin.value, begin.zone);
    const external = props.get('UID')?.value?.slice(0, 400);
    if (
      !title ||
      !start ||
      !external ||
      props.has('RRULE') ||
      props.has('RECURRENCE-ID') ||
      props.get('STATUS')?.value === 'CANCELLED'
    ) {
      skipped++;
      continue;
    }
    rows.push({
      external,
      title,
      course,
      ...start,
      kind: 'Course date',
      body: unescape(props.get('DESCRIPTION')?.value || '').slice(0, 6000)
    });
  }
  return { rows, skipped };
}
function safeLink(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
function importCalendar() {
  panel.append(
    el(
      'p',
      'Import deadlines and events from a Canvas calendar file. Reimporting updates existing entries with matching calendar IDs.'
    )
  );
  panel.append(
    form(
      [
        field('Course or calendar name', 'course', 'Canvas'),
        field('Calendar file', 'file', '', {
          type: 'file',
          accept: '.ics,text/calendar'
        })
      ],
      'Import dates',
      async ({ course, file }) => {
        if (!file.size || file.size > 1048576)
          return feedback('Choose an .ics file under 1 MB.');
        const { rows, skipped } = readCalendar(await file.text(), course);
        let added = 0,
          updated = 0;
        if (rows.length)
          change((s) => {
            for (const entry of rows) {
              const existing = s.canvas.find(
                (c) => c.external === entry.external
              );
              if (existing) {
                Object.assign(existing, entry, { kind: existing.kind });
                updated++;
              } else {
                s.canvas.push({ ...entry, id: uid(), done: false });
                added++;
              }
            }
          });
        feedback(
          added +
            ' added, ' +
            updated +
            ' updated and ' +
            skipped +
            ' unsupported or canceled entries skipped.'
        );
      },
      'canvas'
    )
  );
}
export function coursework(id, mode, refresh) {
  const items = state().canvas;
  if (id === 'import') return importCalendar();
  if (!id) {
    const course = el('select');
    course.setAttribute('aria-label', 'Filter by course');
    course.add(new Option('All courses', ''));
    for (const name of [...new Set(items.map((i) => i.course))].sort())
      course.add(new Option(name, name));
    const status = el('select');
    status.setAttribute('aria-label', 'Coursework status');
    for (const type of ['Open', 'Completed', 'All'])
      status.add(new Option(type, type));
    toolbar(
      open('Add coursework', 'canvas/new'),
      open('Import Canvas calendar', 'canvas/import'),
      course,
      status
    );
    const results = el('div');
    panel.append(results);
    function update() {
      const rows = items
        .filter(
          (i) =>
            (!course.value || i.course === course.value) &&
            (status.value === 'All' ||
              Boolean(i.done) === (status.value === 'Completed'))
        )
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      results.replaceChildren();
      if (!rows.length)
        results.append(el('p', 'No coursework matches these filters.'));
      for (const item of rows)
        results.append(
          row(
            item.title,
            [
              item.course,
              item.kind,
              dateLabel(item.date) + ' at ' + item.time,
              item.submission
                ? 'Submitted'
                : item.done
                  ? 'Done'
                  : item.date < day()
                    ? 'Overdue'
                    : ''
            ]
              .filter(Boolean)
              .join(' · '),
            open('View', 'canvas/' + item.id)
          )
        );
    }
    course.onchange = update;
    status.onchange = update;
    update();
    return;
  }
  const item = items.find((i) => i.id === id);
  if (id !== 'new' && !item) return missing('canvas');
  if (id === 'new' || mode === 'edit') {
    const editor = form(
      [
        field('Title', 'title', item?.title || prefill('title')),
        field('Course', 'course', item?.course || prefill('course')),
        field('Type', 'kind', item?.kind || 'Assignment', {
          options: ['Assignment', 'Course date']
        }),
        field('Date', 'date', item?.date || day(), { type: 'date' }),
        field('Time', 'time', item?.time || '23:59', { type: 'time' }),
        field('Instructions or notes', 'body', item?.body || '', {
          type: 'textarea',
          maxlength: 6000,
          required: false
        }),
        field('Course page URL', 'sourceURL', item?.sourceURL || '', {
          type: 'url',
          required: false
        })
      ],
      'Save coursework',
      (v) => {
        if (v.sourceURL && !safeLink(v.sourceURL))
          return feedback('Use an HTTP(S) course page link.');
        const key = item?.id || uid();
        change((s) => {
          const current = s.canvas.find((c) => c.id === key);
          if (current)
            Object.assign(
              current,
              v,
              v.kind === 'Course date' ? { done: false, submission: null } : {}
            );
          else s.canvas.push({ ...v, id: key, done: false });
        });
        go('canvas/' + key);
      },
      item ? 'canvas/' + id : 'canvas'
    );
    panel.append(editor);
    return;
  }
  panel.append(
    el('h3', item.title),
    el('p', item.course + ' · ' + dateLabel(item.date) + ' at ' + item.time),
    el('p', item.body, 'prose')
  );
  if (safeLink(item.sourceURL)) {
    const outside = link('Open course page', safeLink(item.sourceURL));
    outside.target = '_blank';
    outside.rel = 'noopener noreferrer';
    panel.append(outside);
  }
  if (mode === 'submit' && item.kind === 'Assignment') {
    panel.append(
      form(
        [
          field('Response', 'text', item.submission?.text || '', {
            type: 'textarea',
            maxlength: 6000,
            required: false
          }),
          field('Attachment', 'file', '', { type: 'file', required: false })
        ],
        'Save local submission',
        async (v) => {
          const file = (await attachment(v.file)) || item.submission?.file;
          if (!file && !v.text)
            return feedback('Add a response or an attachment.');
          change((s) => {
            const current = s.canvas.find((c) => c.id === id);
            if (!current) throw new Error('This assignment was removed.');
            current.done = true;
            current.submission = {
              date: day(),
              text: v.text,
              ...(file ? { file } : {})
            };
            notify(
              s,
              current.title + ' · Saved',
              'Your assignment copy is in Coursework.',
              'canvas/' + id
            );
          });
          go('canvas/' + id);
        },
        'canvas/' + id
      )
    );
    return;
  }
  const controls = [open('Edit', 'canvas/' + id + '/edit')];
  if (item.kind === 'Assignment') {
    if (item.submission) {
      panel.append(
        el('h3', 'Local submission'),
        el('p', item.submission.text, 'prose')
      );
      if (item.submission.file)
        panel.append(
          action('Download ' + item.submission.file.name, () =>
            downloadAttachment(item.submission.file)
          )
        );
    }
    controls.push(
      open(
        item.submission ? 'Edit submission' : 'Prepare submission',
        'canvas/' + id + '/submit'
      )
    );
    controls.push(
      action(item.done ? 'Reopen' : 'Mark done', () => {
        change((s) => {
          const current = s.canvas.find((c) => c.id === id);
          if (current) current.done = !item.done;
        });
        refresh();
      })
    );
  }
  controls.push(
    action('Delete', () => {
      if (confirm('Delete ' + item.title + '?')) {
        change((s) => {
          s.canvas = s.canvas.filter((c) => c.id !== id);
        });
        go('canvas');
      }
    }),
    open('Back to coursework', 'canvas')
  );
  toolbar(...controls);
}
