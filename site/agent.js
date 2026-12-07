import { gradeSummary } from './modules/courses.js';
import {
  agenda,
  dateLabel,
  day,
  meetings,
  state,
  change,
  uid
} from './student.js';

export const prompts = [
  'Give me my daily briefing',
  'Add task: Read chapter 4',
  'Show my assignments',
  'Show my grades',
  'What classes do I have tomorrow?',
  'Plan event: Study group',
  'Show my unread email',
  'Start a reimbursement',
  'Start a school application'
];

const fmt = (intro, lines, empty) =>
  lines.length ? intro + '\n' + lines.join('\n') : empty;
export function respond(input) {
  const q = input.trim().toLowerCase(),
    s = state();
  const reply = (text, ...links) => ({ text, links });
  const task = /^(?:add|create) (?:a )?task\s*:\s*(.+)$/i.exec(input);
  if (task) {
    const title = task[1].trim().slice(0, 240);
    const when = day(1);
    return {
      ...reply('Add “' + title + '” for ' + dateLabel(when) + ' at 17:00?', [
        'Choose date and priority',
        'tasks/new',
        { title, date: when }
      ]),
      action: {
        label: 'Add task',
        run: () => {
          const id = uid();
          change((st) => {
            st.tasks.unshift({
              id,
              title,
              date: when,
              time: '17:00',
              priority: 'Normal',
              notes: '',
              done: false
            });
          });
          return reply('Task added.', ['Open task', 'tasks/' + id]);
        }
      }
    };
  }
  const complete = /^(?:complete|finish) task\s*:\s*(.+)$/i.exec(input);
  if (complete) {
    const matches = s.tasks.filter(
      (t) =>
        !t.done && t.title.toLowerCase() === complete[1].trim().toLowerCase()
    );
    if (matches.length !== 1)
      return reply('Choose the task to complete in your workspace.', [
        'Open tasks',
        'tasks'
      ]);
    const task = matches[0];
    return {
      ...reply('Complete “' + task.title + '”?'),
      action: {
        label: 'Complete task',
        run: () => {
          const record = state().tasks.find((t) => t.id === task.id);
          if (!record)
            return reply('That task was deleted.', ['Open tasks', 'tasks']);
          change((st) => {
            st.tasks.find((t) => t.id === task.id).done = true;
          });
          return reply('Task completed.', ['Open tasks', 'tasks']);
        }
      }
    };
  }
  const event = /^(?:add|plan|create) (?:an )?event\s*:\s*(.+)$/i.exec(input);
  if (event)
    return reply('Pick the time and location.', [
      'Open event form',
      'agenda/new',
      { title: event[1].slice(0, 240) }
    ]);
  const note = /^(?:new|take|add) (?:a )?note\s*:\s*(.+)$/i.exec(input);
  if (note)
    return reply('Open a note with this title.', [
      'Open notebook',
      'notes/new',
      { title: note[1].slice(0, 240) }
    ]);
  if (/briefing|what needs my attention|daily summary|每日简报/.test(q)) {
    const next = agenda(s).find(
      (e) => new Date(e.date + 'T' + e.time) >= new Date()
    );
    const unread = s.mail.filter((m) => m.folder === 'Inbox' && !m.read).length;
    const overdue = [
      ...s.tasks,
      ...s.canvas.filter((c) => c.kind === 'Assignment')
    ].filter((t) => !t.done && t.date < day()).length;
    const review = [...s.requests, ...s.expenses].filter((r) =>
      ['Submitted', 'In review', 'Returned'].includes(r.status)
    ).length;
    return reply(
      (next
        ? 'Next: ' +
          next.title +
          ' · ' +
          dateLabel(next.date) +
          ' at ' +
          next.time
        : 'No more events over the next seven days.') +
        '\n' +
        unread +
        ' unread emails · ' +
        overdue +
        ' overdue items · ' +
        review +
        ' applications or expenses in progress.',
      ['Open overview', 'overview']
    );
  }
  if (/expense|reimburse|receipt|报销/.test(q)) {
    if (/new|start|create|file|claim|申请/.test(q))
      return reply('Fill in the amount and attach your receipt.', [
        'New reimbursement',
        'expenses/new'
      ]);
    return reply(
      fmt(
        'Reimbursements:',
        s.expenses
          .slice(0, 5)
          .map(
            (r) => r.title + ' · $' + r.amount.toFixed(2) + ' · ' + r.status
          ),
        'You have no reimbursements.'
      ),
      ['Open expenses', 'expenses']
    );
  }
  if (
    /school application|my applications?|travel authorization|course approval|申报/.test(
      q
    )
  ) {
    if (/new|start|create|file/.test(q))
      return reply('Choose an application type and save the details.', [
        'New application',
        'requests/new'
      ]);
    return reply(
      fmt(
        'Applications:',
        s.requests.slice(0, 5).map((r) => r.title + ' · ' + r.status),
        'You have no applications.'
      ),
      ['Open applications', 'requests']
    );
  }
  if (/mail|inbox|邮箱|邮件/.test(q)) {
    if (/draft|compose|write/.test(q))
      return reply('Open a new draft.', ['Compose', 'mail/compose']);
    const unread = s.mail.filter((m) => !m.read && m.folder === 'Inbox');
    return reply(
      fmt(
        'Unread inbox:',
        unread.slice(0, 5).map((m) => m.subject),
        'Your inbox is caught up.'
      ),
      ...unread.slice(0, 3).map((m) => [m.subject, 'mail/' + m.id]),
      ['Open inbox', 'mail']
    );
  }
  if (/\bgrade|成绩/.test(q)) {
    const found = s.courses.filter((c) => q.includes(c.code.toLowerCase()));
    const choices = found.length ? found : s.courses;
    return reply(
      fmt(
        'Recorded grades:',
        choices.map((c) => {
          const score = gradeSummary(s, c.id);
          return (
            c.code +
            ' · ' +
            (score
              ? score.average.toFixed(1) +
                '% across ' +
                Number(score.weight.toFixed(2)) +
                '% of course weight'
              : 'No results yet')
          );
        }),
        'Add a course to start tracking grades.'
      ),
      ...choices.slice(0, 3).map((c) => [c.code, 'courses/' + c.id]),
      ['Open courses', 'courses']
    );
  }
  if (/document|my files|文件/.test(q))
    return reply(
      'Your course, application and expense attachments are in Documents.',
      ['Open documents', 'files']
    );
  if (/search (my|the) workspace|全局搜索/.test(q))
    return reply('Search courses, assignments, email and other records.', [
      'Search workspace',
      'search'
    ]);
  if (/canvas|assignment|coursework|homework|作业/.test(q)) {
    if (/import/.test(q))
      return reply('Select a Canvas calendar file saved on your device.', [
        'Import Canvas calendar',
        'canvas/import'
      ]);
    const items = s.canvas
      .filter(
        (c) => !c.done && (/date|canvas/.test(q) || c.kind === 'Assignment')
      )
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .slice(0, 6);
    return reply(
      fmt(
        'Open coursework:',
        items.map((c) => c.title + ' · ' + dateLabel(c.date) + ' at ' + c.time),
        'No open coursework.'
      ),
      ...items.slice(0, 3).map((c) => [c.title, 'canvas/' + c.id]),
      ['Open coursework', 'canvas']
    );
  }
  if (/class|timetable|课表/.test(q)) {
    if (/today|tomorrow|今天|明天/.test(q)) {
      const offset = /tomorrow|明天/.test(q) ? 1 : 0;
      return reply(
        fmt(
          'Classes on ' + dateLabel(day(offset)) + ':',
          meetings(s, offset).map(
            (c) => c.start + '–' + c.end + ' · ' + c.title + ' · ' + c.room
          ),
          'No classes on ' + dateLabel(day(offset)) + '.'
        ),
        ['Open timetable', 'timetable']
      );
    }
    return reply('You have ' + s.classes.length + ' weekly meetings.', [
      'Open timetable',
      'timetable'
    ]);
  }
  if (/\btasks?\b|待办/.test(q)) {
    const list = s.tasks
      .filter((t) => !t.done)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);
    return reply(
      fmt(
        'Open tasks:',
        list.map((t) => t.title + ' · ' + dateLabel(t.date)),
        'No open tasks.'
      ),
      ['Open tasks', 'tasks']
    );
  }
  if (/club|rsvp|社团/.test(q))
    return reply(
      fmt(
        'Club events:',
        s.clubs
          .slice(0, 6)
          .map(
            (c) =>
              c.event +
              ' · ' +
              dateLabel(c.date) +
              (c.rsvp ? ' · Attending' : '')
          ),
        'No club events.'
      ),
      ['Open clubs', 'clubs']
    );
  if (/profile|account|账号|个人信息/.test(q))
    return reply(s.profile.preferred + ' · ' + s.profile.program, [
      'Open account',
      'account'
    ]);
  if (/note|notebook|笔记/.test(q))
    return reply('Your workspace contains ' + s.notes.length + ' notes.', [
      'Open notebook',
      'notes'
    ]);
  if (/upcoming|week|agenda|dates?|calendar|schedule|日程/.test(q))
    return reply(
      fmt(
        'On your calendar:',
        agenda(s)
          .slice(0, 7)
          .map((e) => e.title + ' · ' + dateLabel(e.date) + ' at ' + e.time),
        'Your calendar is clear.'
      ),
      ['Open calendar', 'agenda']
    );
  return reply(
    'Ask about your current workspace, or try “Add task: Read chapter 4”.',
    ['Open workspace', 'overview']
  );
}
