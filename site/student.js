// Shared by the conversation and campus pages. All dates use the browser's local calendar.
export const STORE = 'spa.workspace.v1';
const STUDENT_SERVICES_EMAIL = 'student-services@campus.example';
export const sections = {
  overview: 'Overview',
  search: 'Search',
  agenda: 'Calendar',
  tasks: 'Tasks',
  timetable: 'Timetable',
  courses: 'Courses',
  canvas: 'Coursework',
  notes: 'Notebook',
  mail: 'Inbox',
  requests: 'Applications',
  expenses: 'Expenses',
  files: 'Documents',
  clubs: 'Clubs',
  account: 'Account'
};
export const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function day(offset = 0, base = new Date()) {
  const date = new Date(base);
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}
export function dateLabel(value) {
  return new Date(value + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
export const uid = () => crypto.randomUUID();
function seed() {
  return {
    version: 1,
    profile: {
      name: 'Alex Morgan',
      preferred: 'Alex',
      program: 'Computer Science',
      year: 'Graduate, year 1',
      email: 'alex@campus.example',
      notifications: true
    },
    classes: [
      {
        id: 'cs601',
        title: 'CS 601 · Web development',
        weekday: 1,
        start: '18:00',
        end: '20:45',
        room: 'Demo room 214'
      },
      {
        id: 'cs669',
        title: 'CS 669 · Database design',
        weekday: 3,
        start: '18:00',
        end: '20:45',
        room: 'Demo room 306'
      }
    ],
    canvas: [
      {
        id: 'schema',
        title: 'Database schema draft',
        course: 'CS 669',
        date: day(2),
        time: '23:59',
        kind: 'Assignment',
        body: 'Sketch a relational schema for the campus library. Include primary keys and a short explanation of your relationships.',
        done: false
      },
      {
        id: 'project',
        title: 'Project proposal',
        course: 'CS 601',
        date: day(5),
        time: '17:00',
        kind: 'Assignment',
        body: 'Describe your web application, its audience and one interaction you plan to prototype.',
        done: false
      },
      {
        id: 'conference',
        title: 'Project conference',
        course: 'CS 601',
        date: day(4),
        time: '16:00',
        kind: 'Course date',
        body: 'Bring your proposal outline to the course discussion.',
        done: false
      }
    ],
    clubs: [
      {
        id: 'computing',
        title: 'Computing Society',
        event: 'Student project night',
        date: day(3),
        time: '18:30',
        place: 'Demo makerspace',
        member: false,
        rsvp: false
      },
      {
        id: 'photo',
        title: 'Campus Photography',
        event: 'Charles River photo walk',
        date: day(6),
        time: '10:00',
        place: 'Demo student center',
        member: false,
        rsvp: false
      }
    ],
    mail: [
      {
        id: 'welcome',
        folder: 'Inbox',
        from: STUDENT_SERVICES_EMAIL,
        to: 'alex@campus.example',
        subject: 'Welcome to the semester',
        body: 'Your weekly class schedule is ready. Check your course meetings before the first session.',
        link: 'timetable',
        read: false,
        date: day()
      },
      {
        id: 'canvas-mail',
        folder: 'Inbox',
        from: 'canvas@campus.example',
        to: 'alex@campus.example',
        subject: 'Database schema draft is available',
        body: 'The assignment brief and due date are available in your Canvas workspace.',
        link: 'canvas/schema',
        read: false,
        date: day()
      }
    ],
    requests: [],
    expenses: [],
    budget: 450,
    courses: [
      {
        id: 'web',
        code: 'CS 601',
        title: 'Web development',
        term: 'Current semester',
        instructor: '',
        credits: 4,
        portal: ''
      },
      {
        id: 'database',
        code: 'CS 669',
        title: 'Database design',
        term: 'Current semester',
        instructor: '',
        credits: 4,
        portal: ''
      }
    ],
    grades: [
      {
        id: 'web-quiz',
        courseId: 'web',
        title: 'First quiz',
        earned: 18,
        possible: 20,
        weight: 10
      }
    ],
    files: [],
    events: [
      {
        id: 'office-hours',
        title: 'Writing center appointment',
        date: day(1),
        time: '15:00',
        end: '15:30',
        location: 'Library, second floor'
      }
    ],
    tasks: [
      {
        id: 'reading',
        title: 'Read the project brief',
        date: day(1),
        time: '17:00',
        priority: 'Normal',
        notes: 'Bring one question to class.',
        done: false
      }
    ],
    notes: [
      {
        id: 'term',
        title: 'This semester',
        course: '',
        body: 'Keep a list of project ideas and questions for office hours here.',
        date: day()
      }
    ]
  };
}
const recordFields = {
  courses: ['code', 'title', 'term', 'instructor', 'portal'],
  grades: ['courseId', 'title'],
  files: ['title', 'category', 'date'],

  classes: ['title', 'start', 'end', 'room'],
  canvas: ['title', 'course', 'date', 'time', 'kind', 'body'],
  clubs: ['title', 'event', 'date', 'time', 'place'],
  mail: ['folder', 'from', 'to', 'subject', 'body', 'date'],
  requests: ['title', 'category', 'date', 'reason', 'status'],
  expenses: ['title', 'category', 'date', 'reason', 'status', 'receipt'],
  events: ['title', 'date', 'time', 'end', 'location'],
  tasks: ['title', 'date', 'time', 'priority', 'notes'],
  notes: ['title', 'course', 'date', 'body']
};
function textFields(obj, fields) {
  return !!obj && fields.every((key) => typeof obj[key] === 'string');
}
function validAttachment(file) {
  return (
    !file ||
    (textFields(file, ['name', 'data']) &&
      file.data.length <= 524288 &&
      /^[A-Za-z0-9+/]*={0,2}$/.test(file.data) &&
      file.data.length % 4 === 0)
  );
}
function upgrade(s) {
  if (s.courses == null) {
    const codes = [
      ...new Set(
        (Array.isArray(s.canvas) ? s.canvas : [])
          .map((item) => item?.course)
          .filter((code) => typeof code === 'string' && code.trim())
      )
    ];
    s.courses = codes.map((code, index) => ({
      id: 'existing-course-' + index,
      code,
      title: 'Course details',
      term: 'Current semester',
      instructor: '',
      credits: 0,
      portal: ''
    }));
  }
  s.grades ??= [];
  s.files ??= [];
  return s;
}
export function parseBackup(raw) {
  const invalid = () => new Error('Choose a valid backup exported from SPA.');
  if (raw.length > 3500000) throw invalid();
  let s;
  try {
    s = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  if (
    s?.version !== 1 ||
    !textFields(s.profile, ['name', 'preferred', 'program', 'year', 'email']) ||
    typeof s.profile.notifications !== 'boolean' ||
    !Number.isFinite(s.budget) ||
    s.budget < 0
  )
    throw invalid();
  upgrade(s);
  for (const [collection, fields] of Object.entries(recordFields)) {
    const rows = s[collection];
    if (
      !Array.isArray(rows) ||
      new Set(rows.map((r) => r?.id)).size !== rows.length
    )
      throw invalid();
    if (
      !rows.every(
        (r) =>
          textFields(r, ['id', ...fields]) &&
          /^[\w-]+$/.test(r.id) &&
          validAttachment(r.file) &&
          (!r.submission ||
            (textFields(r.submission, ['text', 'date']) &&
              validAttachment(r.submission.file)))
      )
    )
      throw invalid();
  }
  if (
    s.classes.some(
      (r) => !Number.isInteger(r.weekday) || r.weekday < 0 || r.weekday > 6
    ) ||
    [...s.requests, ...s.expenses].some(
      (r) =>
        !Array.isArray(r.history) ||
        !r.history.every((h) => textFields(h, ['status', 'date']))
    ) ||
    s.expenses.some((r) => !Number.isFinite(r.amount) || r.amount <= 0) ||
    s.courses.some((c) => !Number.isFinite(c.credits) || c.credits < 0) ||
    s.grades.some(
      (g) =>
        [g.earned, g.possible, g.weight].some((v) => !Number.isFinite(v)) ||
        g.possible <= 0 ||
        g.earned < 0 ||
        g.earned > g.possible ||
        g.weight <= 0 ||
        g.weight > 100 ||
        !s.courses.some((c) => c.id === g.courseId)
    ) ||
    s.files.some((f) => !f.file)
  )
    throw invalid();
  return s;
}
let memory;
export let storageNotice = '';
export function state() {
  if (storageNotice) return memory;
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) return upgrade(JSON.parse(raw));
    memory = seed();
    localStorage.setItem(STORE, JSON.stringify(memory));
  } catch {
    memory ??= seed();
    storageNotice =
      'Browser storage is unavailable. Changes will last for this page only.';
  }
  return memory;
}
export function change(edit) {
  const next = structuredClone(state());
  edit(next);
  persist(next);
  return next;
}
function persist(next) {
  const raw = JSON.stringify(next);
  if (raw.length > 3500000)
    throw new Error(
      'Workspace storage is full. Download a backup and remove unused attachments.'
    );
  try {
    localStorage.setItem(STORE, raw);
    storageNotice = '';
  } catch (error) {
    if (error.name === 'QuotaExceededError')
      throw new Error(
        'Browser storage is full. Remove unused attachments and try again.'
      );
    storageNotice =
      'Browser storage is unavailable. Changes will last for this page only.';
  }
  memory = next;
}
export function restore(s) {
  persist(s);
}
export function reset() {
  persist(seed());
}
export function notify(s, subject, body, link) {
  if (s.profile.notifications)
    s.mail.unshift({
      id: uid(),
      folder: 'Inbox',
      from: STUDENT_SERVICES_EMAIL,
      to: s.profile.email,
      subject,
      body,
      link,
      read: false,
      date: day()
    });
}
export function meetings(s, offset) {
  const weekday = new Date(day(offset) + 'T12:00:00').getDay();
  return s.classes
    .filter((c) => c.weekday === weekday)
    .sort((a, b) => a.start.localeCompare(b.start));
}
export function agenda(s, horizon = 7, offset = 0) {
  const entries = [];
  for (let i = offset; i < offset + horizon; i++) {
    for (const c of meetings(s, i))
      entries.push({
        title: c.title,
        date: day(i),
        time: c.start,
        end: c.end,
        link: 'timetable',
        source: c.room
      });
  }
  for (const c of s.canvas.filter((c) => !c.done))
    entries.push({ ...c, link: 'canvas/' + c.id, source: c.course });
  for (const c of s.clubs.filter((c) => c.rsvp))
    entries.push({ ...c, title: c.event, link: 'clubs', source: c.title });
  for (const event of s.events)
    entries.push({
      ...event,
      link: 'agenda/' + event.id,
      source: event.location || 'Personal'
    });
  for (const task of s.tasks.filter((t) => !t.done))
    entries.push({ ...task, link: 'tasks/' + task.id, source: 'Task' });
  return entries
    .filter((e) => e.date >= day(offset) && e.date < day(offset + horizon))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
export function campusURL(route, fields) {
  return (
    'campus.html' +
    (fields ? '?' + new URLSearchParams(fields) : '') +
    '#' +
    route
  );
}
