import { campusURL, change, dateLabel, state, uid } from '../student.js';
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

function courseEditor(course) {
  panel.append(
    form(
      [
        field('Course code', 'code', course?.code || prefill('code')),
        field('Course name', 'title', course?.title || ''),
        field('Term', 'term', course?.term || 'Current semester'),
        field('Instructor', 'instructor', course?.instructor || '', {
          required: false
        }),
        field('Credits', 'credits', course?.credits ?? 3, {
          type: 'number',
          min: '0',
          max: '30',
          step: '.5'
        }),
        field('Course portal', 'portal', course?.portal || '', {
          type: 'url',
          required: false
        })
      ],
      'Save course',
      (v) => {
        if (v.portal && !/^https?:\/\//i.test(v.portal))
          return feedback('Use an HTTP or HTTPS portal link.');
        const id = course?.id || uid();
        if (
          state().courses.some(
            (c) => c.id !== id && c.code.toLowerCase() === v.code.toLowerCase()
          )
        )
          return feedback('That course code is already in use.');
        change((s) => {
          const entry = s.courses.find((c) => c.id === id);
          if (entry) {
            if (entry.code !== v.code) {
              const previous = entry.code.toLowerCase();
              for (const r of [...s.canvas, ...s.notes])
                if (r.course.toLowerCase() === previous) r.course = v.code;
            }
            Object.assign(entry, v, { credits: Number(v.credits) });
          } else s.courses.push({ ...v, id, credits: Number(v.credits) });
        });
        go('courses/' + id);
      },
      course ? 'courses/' + course.id : 'courses'
    )
  );
}
function gradeEditor(course, id) {
  const current = state().grades.find(
    (g) => g.id === id && g.courseId === course.id
  );
  const path = 'courses/' + course.id;
  if (id !== 'new' && !current) return missing(path);
  panel.append(
    form(
      [
        field('Assessment', 'title', current?.title || ''),
        field('Points earned', 'earned', current?.earned ?? '', {
          type: 'number',
          min: '0',
          step: '.01'
        }),
        field('Points possible', 'possible', current?.possible ?? '', {
          type: 'number',
          min: '.01',
          step: '.01'
        }),
        field('Course weight (%)', 'weight', current?.weight ?? '', {
          type: 'number',
          min: '.01',
          max: '100',
          step: '.01'
        })
      ],
      'Save result',
      (v) => {
        const [earned, possible, weight] = ['earned', 'possible', 'weight'].map(
          (k) => Number(v[k])
        );
        if (earned > possible)
          return feedback('Points earned cannot exceed points possible.');
        const other = state()
          .grades.filter((g) => g.courseId === course.id && g.id !== id)
          .reduce((sum, g) => sum + Math.round(g.weight * 100), 0);
        if (other + Math.round(weight * 100) > 10000)
          return feedback('Course assessment weights may total at most 100%.');
        const grade = {
          title: v.title,
          earned,
          possible,
          weight,
          courseId: course.id
        };
        change((s) => {
          if (!s.courses.some((c) => c.id === course.id))
            throw new Error('The course was removed.');
          if (current) {
            const item = s.grades.find((g) => g.id === id);
            if (!item) throw new Error('This result was removed.');
            Object.assign(item, grade);
          } else s.grades.push({ ...grade, id: uid() });
        });
        go(path);
      },
      path
    )
  );
  if (current)
    toolbar(
      action('Delete result', () => {
        if (confirm('Delete this assessment result?')) {
          change((s) => {
            s.grades = s.grades.filter((g) => g.id !== id);
          });
          go(path);
        }
      })
    );
}
export function gradeSummary(s, id) {
  const grades = s.grades.filter((g) => g.courseId === id);
  const weight = grades.reduce((sum, g) => sum + g.weight, 0);
  if (!weight) return null;
  return {
    weight,
    average:
      (grades.reduce((sum, g) => sum + (g.earned / g.possible) * g.weight, 0) /
        weight) *
      100
  };
}
export function courses(id, mode, assessment) {
  const s = state();
  if (!id) {
    toolbar(open('Add course', 'courses/new'));
    if (!s.courses.length)
      panel.append(
        el('p', 'Add a course to collect its coursework, notes and results.')
      );
    for (const c of s.courses)
      panel.append(
        row(
          c.code + ' · ' + c.title,
          [c.term, c.credits + ' credits', c.instructor]
            .filter(Boolean)
            .join(' · '),
          open('Open course', 'courses/' + c.id)
        )
      );
    return;
  }
  const course = s.courses.find((c) => c.id === id);
  if (id === 'new') return courseEditor();
  if (!course) return missing('courses');
  if (mode === 'edit') return courseEditor(course);
  if (mode === 'grade') return gradeEditor(course, assessment);
  const path = 'courses/' + id;
  panel.append(
    el('h2', course.code + ' · ' + course.title),
    el(
      'p',
      [course.term, course.credits + ' credits', course.instructor]
        .filter(Boolean)
        .join(' · '),
      'course-meta'
    )
  );
  const controls = [
    open('Edit course', path + '/edit'),
    link(
      'Add coursework',
      campusURL('canvas/new', { course: course.code }),
      'button-link'
    ),
    link(
      'New course note',
      campusURL('notes/new', { course: course.code }),
      'button-link'
    )
  ];
  if (/^https?:\/\//i.test(course.portal))
    controls.push(link('Open course portal', course.portal, 'button-link'));
  toolbar(...controls);
  panel.append(el('h3', 'Gradebook'));
  const score = gradeSummary(s, id);
  const summary = el('p', undefined, 'course-grade');
  if (score)
    summary.append(
      el('strong', score.average.toFixed(1) + '%'),
      ' weighted average across ' +
        Number(score.weight.toFixed(2)) +
        '% of the course grade.'
    );
  else summary.textContent = 'No assessment results recorded.';
  panel.append(summary, open('Add result', path + '/grade/new'));
  for (const g of s.grades.filter((g) => g.courseId === id))
    panel.append(
      row(
        g.title,
        g.earned + ' / ' + g.possible + ' points · ' + g.weight + '% weight',
        open('Edit result', path + '/grade/' + g.id)
      )
    );
  const code = course.code.toLowerCase();
  const work = s.canvas
    .filter((c) => c.course.toLowerCase() === code)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const notes = s.notes.filter((c) => c.course.toLowerCase() === code);
  const sections = [
    [
      'Coursework',
      work,
      'canvas',
      (item) => dateLabel(item.date) + (item.done ? ' · Done' : '')
    ],
    ['Notes', notes, 'notes', (item) => dateLabel(item.date)]
  ];
  for (const [label, items, route, details] of sections) {
    const section = el('section', undefined, 'course-section');
    section.append(el('h3', label));
    if (!items.length)
      section.append(
        el('p', 'No ' + label.toLowerCase() + ' for this course.')
      );
    for (const item of items)
      section.append(
        row(item.title, details(item), open('View', route + '/' + item.id))
      );
    panel.append(section);
  }
  toolbar(
    open('All courses', 'courses'),
    action('Remove course', () => {
      if (
        confirm(
          'Remove this course and its gradebook? Coursework and notes will stay in your workspace.'
        )
      ) {
        change((st) => {
          st.courses = st.courses.filter((c) => c.id !== id);
          st.grades = st.grades.filter((g) => g.courseId !== id);
        });
        go('courses');
      }
    })
  );
}
