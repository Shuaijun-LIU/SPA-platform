import {
  STORE,
  sections,
  days,
  day,
  dateLabel,
  state,
  change,
  reset,
  restore,
  parseBackup,
  storageNotice,
  agenda,
  notify,
  uid
} from './student.js';
import { el, field, link, row } from './ui.js';
import {
  panel,
  form,
  toolbar,
  open,
  go,
  feedback,
  missing,
  action,
  prefill
} from './forms.js';
import { mailbox, workflows } from './workflows.js';
import { coursework } from './modules/coursework.js';
import { calendar, records } from './modules/planner.js';
import { download } from './modules/files.js';
import { courses } from './modules/courses.js';
import { documents, workspaceSearch } from './modules/library.js';

function account() {
  const p = state().profile;
  const check = el('label');
  const c = el('input');
  c.type = 'checkbox';
  c.name = 'updates';
  c.checked = p.notifications;
  check.append(c, ' Send activity updates to my demo inbox');
  panel.append(
    form(
      [
        field('Full name', 'name', p.name),
        field('Preferred name', 'preferred', p.preferred),
        field('Program', 'program', p.program),
        field('Year of study', 'year', p.year),
        field('Demo school email', 'email', p.email, { type: 'email' }),
        check
      ],
      'Save changes',
      (v) => {
        change((s) => {
          s.profile = {
            name: v.name,
            preferred: v.preferred,
            program: v.program,
            year: v.year,
            email: v.email,
            notifications: !!v.updates
          };
        });
        feedback('Account details saved.');
      }
    )
  );
  panel.append(el('hr'));
  toolbar(
    action('Download workspace backup', () =>
      download('spa-workspace.json', JSON.stringify(state()))
    ),
    open('Restore backup', 'account/restore'),
    action('Reset sample workspace', () => {
      if (confirm('Replace the current workspace with the sample data?')) {
        reset();
        render();
        feedback('Sample workspace restored.');
      }
    })
  );
}
function restoreAccount() {
  panel.append(
    el('p', 'Restoring a backup replaces the records in this browser.')
  );
  panel.append(
    form(
      [
        field('SPA backup', 'file', '', {
          type: 'file',
          accept: '.json,application/json'
        })
      ],
      'Restore workspace',
      async ({ file }) => {
        if (!file.size || file.size > 3500000)
          return feedback('Choose an SPA backup under 3.5 MB.');
        const backup = parseBackup(await file.text());
        if (confirm('Replace this workspace with the selected backup?')) {
          restore(backup);
          go('account');
        }
      },
      'account'
    )
  );
}
function overview() {
  const s = state();
  const cards = el('div', undefined, 'workspace-summary');
  for (const [count, label, route] of [
    [
      s.canvas.filter((x) => x.kind === 'Assignment' && !x.done).length,
      'Open assignments',
      'canvas'
    ],
    [s.tasks.filter((x) => !x.done).length, 'Open tasks', 'tasks'],
    [
      s.mail.filter((x) => x.folder === 'Inbox' && !x.read).length,
      'Unread email',
      'mail'
    ]
  ]) {
    const card = link('', '#' + route, 'summary-tile');
    card.append(el('strong', String(count)), document.createTextNode(label));
    cards.append(card);
  }
  panel.append(cards);
  toolbar(
    open('Add task', 'tasks/new'),
    open('Add event', 'agenda/new'),
    open('New application', 'requests/new')
  );
  const addGroup = (title, entries, empty) => {
    const block = el('section', undefined, 'overview-block');
    block.append(el('h2', title));
    if (!entries.length) block.append(el('p', empty));
    for (const [label, detail, path] of entries)
      block.append(row(label, detail, open('Open', path)));
    panel.append(block);
  };
  addGroup(
    'Coming up',
    agenda(s)
      .filter((e) => new Date(e.date + 'T' + e.time).getTime() >= Date.now())
      .slice(0, 5)
      .map((e) => [
        e.title,
        dateLabel(e.date) + ' at ' + e.time + ' · ' + e.source,
        e.link
      ]),
    'Nothing else on your calendar in the next seven days.'
  );
  const work = [
    ...s.tasks
      .filter((t) => !t.done && t.date < day())
      .map((t) => [t.title, 'Overdue task', 'tasks/' + t.id]),
    ...s.canvas
      .filter((t) => !t.done && t.kind === 'Assignment' && t.date < day())
      .map((t) => [t.title, 'Overdue assignment', 'canvas/' + t.id]),
    ...s.mail
      .filter((m) => !m.read && m.folder === 'Inbox')
      .slice(0, 3)
      .map((m) => [m.subject, 'Unread email', 'mail/' + m.id]),
    ...['requests', 'expenses'].flatMap((key) =>
      s[key]
        .filter((r) =>
          ['Draft', 'Returned', 'Submitted', 'In review'].includes(r.status)
        )
        .map((r) => [r.title, r.status, key + '/' + r.id])
    )
  ];
  addGroup('Needs attention', work.slice(0, 8), 'You’re caught up.');
}
function timetable(id) {
  const classes = state().classes;
  if (id) {
    const current = classes.find((c) => c.id === id);
    if (id !== 'new' && !current) return missing('timetable');
    panel.append(
      form(
        [
          field('Course', 'title', current?.title || prefill('title')),
          field('Day', 'weekday', days[current?.weekday ?? 1], {
            options: days
          }),
          field('Start', 'start', current?.start || '18:00', { type: 'time' }),
          field('End', 'end', current?.end || '20:00', { type: 'time' }),
          field('Location', 'room', current?.room || '')
        ],
        'Save class',
        (v) => {
          v.weekday = days.indexOf(v.weekday);
          if (v.end <= v.start)
            return feedback('The end time must follow the start time.');
          if (
            state().classes.some(
              (c) =>
                c.id !== id &&
                c.weekday === v.weekday &&
                c.start < v.end &&
                v.start < c.end
            )
          )
            return feedback('This class overlaps another meeting.');
          change((s) => {
            const item = s.classes.find((c) => c.id === id);
            if (item) Object.assign(item, v);
            else s.classes.push({ ...v, id: uid() });
          });
          go('timetable');
        },
        'timetable'
      )
    );
    return;
  }
  toolbar(open('Add class', 'timetable/new'));
  if (!classes.length) panel.append(el('p', 'Your timetable is empty.'));
  for (const c of classes
    .slice()
    .sort(
      (a, b) =>
        ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7) ||
        a.start.localeCompare(b.start)
    )) {
    panel.append(
      row(
        c.title,
        days[c.weekday] + ' · ' + c.start + '–' + c.end + ' · ' + c.room,
        open('Edit', 'timetable/' + c.id),
        action('Remove', () => {
          if (confirm('Remove ' + c.title + ' from your schedule?')) {
            change((s) => {
              s.classes = s.classes.filter((x) => x.id !== c.id);
            });
            render();
          }
        })
      )
    );
  }
}
function clubs(id) {
  if (id) {
    const club = state().clubs.find((c) => c.id === id);
    if (id !== 'new' && !club) return missing('clubs');
    panel.append(
      form(
        [
          field('Club name', 'title', club?.title || ''),
          field('Event', 'event', club?.event || ''),
          field('Date', 'date', club?.date || day(), { type: 'date' }),
          field('Time', 'time', club?.time || '18:00', { type: 'time' }),
          field('Location', 'place', club?.place || '')
        ],
        'Save club event',
        (v) => {
          change((s) => {
            const item = s.clubs.find((c) => c.id === id);
            if (item) Object.assign(item, v);
            else s.clubs.push({ ...v, id: uid(), member: true, rsvp: false });
          });
          go('clubs');
        },
        'clubs'
      )
    );
    return;
  }
  toolbar(open('Add club event', 'clubs/new'));
  for (const c of state().clubs) {
    const update = (join) => {
      change((s) => {
        const club = s.clubs.find((x) => x.id === c.id);
        if (join) {
          club.member = !c.member;
          if (!club.member) club.rsvp = false;
        } else if (club.member) club.rsvp = !c.rsvp;
        const subject = join
          ? (club.member ? 'Joined ' : 'Left ') + club.title
          : (club.rsvp ? 'RSVP confirmed · ' : 'RSVP canceled · ') + club.event;
        notify(
          s,
          subject,
          club.event + ' · ' + dateLabel(club.date) + ' at ' + club.time + '.',
          'clubs'
        );
      });
      render();
    };
    const controls = [
      open('Edit event', 'clubs/' + c.id),
      action(c.member ? 'Leave club' : 'Join club', () => update(true))
    ];
    if (c.member)
      controls.push(
        action(c.rsvp ? 'Cancel RSVP' : 'RSVP', () => update(false))
      );
    panel.append(
      row(
        c.title,
        c.event + ' · ' + dateLabel(c.date) + ' · ' + c.time + ' · ' + c.place,
        ...controls
      )
    );
  }
}
const nav = document.querySelector('#workspace-nav');
for (const [key, label] of Object.entries(sections))
  if (key !== 'search') nav.append(link(label, '#' + key));
function render() {
  const [key, id, mode, detail] = location.hash.slice(1).split('/');
  const section = Object.hasOwn(sections, key) ? key : 'overview';
  state();
  feedback(storageNotice);
  for (const item of nav.querySelectorAll('a')) {
    if (item.hash === '#' + section) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  const active = nav.querySelector('[aria-current="page"]');
  if (active && nav.scrollWidth > nav.clientWidth) {
    const bounds = nav.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    if (activeBounds.right > bounds.right || activeBounds.left < bounds.left)
      nav.scrollLeft += activeBounds.left - bounds.left;
  }
  panel.replaceChildren();
  document.querySelector('#panel-title').textContent = sections[section];
  if (section === 'overview') overview();
  if (section === 'search') workspaceSearch();
  if (section === 'courses') courses(id, mode, detail);
  if (section === 'files') documents(id, render);
  if (section === 'account') id === 'restore' ? restoreAccount() : account();
  if (section === 'agenda') calendar(id, render, mode);
  if (section === 'tasks' || section === 'notes') records(section, id, render);
  if (section === 'timetable') timetable(id);
  if (section === 'canvas') coursework(id, mode, render);
  if (section === 'clubs') clubs(id);
  if (section === 'mail') mailbox(id, mode, render);
  if (section === 'requests' || section === 'expenses')
    workflows(section, id, mode, render);
}
window.addEventListener('hashchange', () => {
  render();
  if (location.hash !== '#search')
    document.querySelector('#panel-title').focus();
});
document.addEventListener('keydown', (e) => {
  if (
    e.key !== '/' ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target.closest('input,textarea,select,[contenteditable]')
  )
    return;
  e.preventDefault();
  if (location.hash === '#search')
    document.querySelector('input[type="search"]')?.focus();
  else go('search');
});
window.addEventListener('storage', (e) => {
  if (e.key === STORE && !panel.querySelector('form')) render();
});
render();
