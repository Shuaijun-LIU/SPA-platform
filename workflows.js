import {
  state,
  change,
  day,
  dateLabel,
  notify,
  uid,
  campusURL
} from './student.js';
import { el, field, row, link } from './ui.js';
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

import { attachment, downloadAttachment } from './modules/files.js';

const labels = {
  requests: {
    single: 'application',
    newLabel: 'New application',
    categories: [
      'Course approval',
      'Travel authorization',
      'Event registration'
    ]
  },
  expenses: {
    single: 'reimbursement',
    newLabel: 'New reimbursement',
    categories: ['Travel', 'Course materials', 'Club event']
  }
};
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
});
function summary(r) {
  return [r.category, r.amount ? money.format(r.amount) : '', r.status]
    .filter(Boolean)
    .join(' · ');
}
export function workflows(kind, id, mode, refresh) {
  const s = state(),
    config = labels[kind],
    expense = kind === 'expenses';
  if (!id) {
    const status = el('select');
    status.setAttribute('aria-label', 'Filter by status');
    for (const value of ['All', ...new Set(s[kind].map((r) => r.status))])
      status.add(new Option(value, value));
    toolbar(open(config.newLabel, kind + '/new'), status);
    if (expense) {
      const committed = s.expenses
        .filter((r) => ['Approved', 'Reimbursed'].includes(r.status))
        .reduce((sum, r) => sum + r.amount, 0);
      panel.append(
        el(
          'p',
          'Term budget: ' +
            money.format(s.budget) +
            ' · Available after approvals: ' +
            money.format(s.budget - committed)
        )
      );
      panel.append(
        form(
          [
            field('Term budget (USD)', 'budget', s.budget, {
              type: 'number',
              min: '0',
              max: '9999999',
              step: '.01'
            })
          ],
          'Set budget',
          (v) => {
            change((st) => {
              st.budget = Number(v.budget);
            });
            refresh();
            feedback('Budget saved.');
          }
        )
      );
    }
    const results = el('div');
    panel.append(results);
    function update() {
      const rows = s[kind].filter(
        (r) => status.value === 'All' || r.status === status.value
      );
      results.replaceChildren();
      if (!rows.length) results.append(el('p', 'No records to show.'));
      for (const r of rows)
        results.append(
          row(r.title, summary(r), open('View', kind + '/' + r.id))
        );
    }
    status.onchange = update;
    update();
    return;
  }
  const r = s[kind].find((x) => x.id === id);
  if (id !== 'new' && !r) return missing(kind);
  if (
    id === 'new' ||
    (mode === 'edit' && ['Draft', 'Returned'].includes(r.status))
  ) {
    const fields = [
      field('Title', 'title', r?.title || prefill('title')),
      field('Category', 'category', r?.category || config.categories[0], {
        options: config.categories
      }),
      field(
        expense ? 'Expense date' : 'Requested date',
        'date',
        r?.date || day(),
        { type: 'date' }
      ),
      field(
        expense ? 'Business purpose' : 'Reason',
        'reason',
        r?.reason || '',
        { type: 'textarea', maxlength: 2000 }
      )
    ];
    if (expense)
      fields.push(
        field('Amount (USD)', 'amount', r?.amount ?? '', {
          type: 'number',
          step: '0.01',
          min: '0.01',
          max: '999999.99'
        }),
        field('Receipt reference', 'receipt', r?.receipt || '', {
          placeholder: 'e.g. Receipt 12',
          required: false
        })
      );
    fields.push(
      field(expense ? 'Receipt file' : 'Supporting file', 'file', '', {
        type: 'file',
        required: false
      })
    );
    panel.append(
      form(
        fields,
        'Save draft',
        async (v) => {
          const file = await attachment(v.file);
          delete v.file;
          if (file) v.file = file;
          const key = r?.id || uid();
          change((st) => {
            const current = st[kind].find((x) => x.id === key);
            if (current && !['Draft', 'Returned'].includes(current.status))
              throw new Error('This item is no longer editable.');
            if (expense) v.amount = Number(v.amount);
            if (current) Object.assign(current, v);
            else
              st[kind].unshift({
                ...v,
                id: key,
                status: 'Draft',
                history: [{ status: 'Draft', date: day() }]
              });
          });
          go(kind + '/' + key);
        },
        kind
      )
    );
    return;
  }
  panel.append(
    el('h3', r.title),
    el('p', summary(r)),
    el('p', dateLabel(r.date)),
    el('p', r.reason, 'prose')
  );
  if (expense && r.receipt) panel.append(el('p', 'Receipt: ' + r.receipt));
  if (r.file)
    panel.append(
      action('Download ' + r.file.name, () => downloadAttachment(r.file))
    );
  const route = kind + '/' + id;
  function advance(label, status) {
    return action(label, () => {
      if (expense && status === 'Submitted' && !r.receipt && !r.file)
        return feedback(
          'Attach a receipt or add a receipt reference before submitting.'
        );
      const reason =
        status === 'Returned'
          ? prompt('What should the student revise?')?.trim()
          : '';
      if (status === 'Returned' && !reason) return;
      change((st) => {
        const item = st[kind].find((x) => x.id === id);
        if (!item || item.status !== r.status) return;
        item.status = status;
        item.history.push({ status, date: day(), reason });
        notify(
          st,
          item.title + ' · ' + status,
          'Your demo ' +
            config.single +
            ' is now ' +
            status.toLowerCase() +
            '.' +
            (reason ? ' ' + reason : ''),
          route
        );
      });
      refresh();
      feedback('Updated in the demo.');
    });
  }
  const controls = [];
  if (['Draft', 'Returned'].includes(r.status))
    controls.push(
      open('Edit draft', route + '/edit'),
      advance('Submit in demo', 'Submitted')
    );
  if (r.status === 'Submitted')
    controls.push(
      advance('Simulate review', 'In review'),
      advance('Withdraw to draft', 'Draft')
    );
  if (r.status === 'In review')
    controls.push(
      advance('Simulate approval', 'Approved'),
      advance('Return for changes', 'Returned')
    );
  if (expense && r.status === 'Approved')
    controls.push(advance('Simulate payment', 'Reimbursed'));
  if (['Draft', 'Returned'].includes(r.status))
    controls.push(
      action('Delete draft', () => {
        if (confirm('Delete ' + r.title + '?')) {
          change((st) => {
            st[kind] = st[kind].filter((x) => x.id !== id);
          });
          go(kind);
        }
      })
    );
  toolbar(...controls, open('Back to list', kind));
  const trail = el('details');
  trail.append(el('summary', 'History'));
  const history = el('ol');
  for (const step of r.history)
    history.append(
      el(
        'li',
        dateLabel(step.date) +
          ' · ' +
          step.status +
          (step.reason ? ' · ' + step.reason : '')
      )
    );
  trail.append(history);
  panel.append(trail);
}

const folders = ['Inbox', 'Starred', 'Drafts', 'Sent', 'Archive'];
export function mailbox(id, mode, refresh) {
  const s = state();
  if (!id || folders.includes(id)) {
    const folder = id || 'Inbox';
    const select = el('select');
    select.setAttribute('aria-label', 'Mail folder');
    for (const name of folders)
      select.add(new Option(name, name, name === folder, name === folder));
    select.onchange = () => go('mail/' + select.value);
    const search = el('input', undefined, 'searchbox');
    search.type = 'search';
    search.placeholder = 'Search current folder';
    search.setAttribute('aria-label', 'Search mail');
    toolbar(select, open('Compose', 'mail/compose'), search);
    const list = el('div');
    panel.append(list);
    function update() {
      const needle = search.value.toLowerCase().trim();
      list.replaceChildren();
      const messages = s.mail.filter(
        (m) =>
          (folder === 'Starred' ? m.starred : m.folder === folder) &&
          [m.subject, m.body, m.from, m.to].some((value) =>
            value.toLowerCase().includes(needle)
          )
      );
      if (!messages.length) list.append(el('p', 'No messages to show.'));
      for (const m of messages) {
        const person = ['Drafts', 'Sent'].includes(folder) ? m.to : m.from;
        list.append(
          row(
            m.subject || 'Untitled draft',
            [person, !m.read ? 'Unread' : ''].filter(Boolean).join(' · '),
            open(m.folder === 'Drafts' ? 'Edit' : 'Read', 'mail/' + m.id)
          )
        );
      }
    }
    search.oninput = update;
    update();
    return;
  }
  const msg = s.mail.find((m) => m.id === id);
  if (id !== 'compose' && !msg) return missing('mail');
  if (id === 'compose' || msg?.folder === 'Drafts' || mode === 'reply') {
    const draft = msg?.folder === 'Drafts' ? msg : null,
      reply = mode === 'reply' ? msg : null;
    const fields = [
      field('To', 'to', draft?.to || reply?.from || prefill('to'), {
        type: 'email',
        required: false
      }),
      field(
        'Subject',
        'subject',
        draft?.subject || (reply ? 'Re: ' + reply.subject : prefill('subject')),
        { required: false }
      ),
      field('Message', 'body', draft?.body || '', {
        type: 'textarea',
        maxlength: 6000,
        required: false
      })
    ];
    function persist(v, send) {
      if (!v.to && !v.subject && !v.body)
        return feedback('Write a message before saving.');
      if (send && (!v.to || !v.subject || !v.body))
        return feedback('Enter a recipient, subject and message to send.');
      const key = draft?.id || uid();
      change((st) => {
        const old = st.mail.find((x) => x.id === key);
        const next = {
          ...v,
          id: key,
          folder: send ? 'Sent' : 'Drafts',
          from: st.profile.email,
          date: day(),
          read: true
        };
        if (old?.folder === 'Drafts') Object.assign(old, next);
        else if (!old) st.mail.unshift(next);
      });
      go(send ? 'mail/Sent' : 'mail/Drafts');
    }
    const editor = form(
      fields,
      'Send in demo',
      (v) => persist(v, true),
      'mail'
    );
    editor.querySelector('.actions').prepend(
      action('Save draft', () => {
        const v = Object.fromEntries(new FormData(editor));
        for (const k of Object.keys(v)) v[k] = v[k].trim();
        persist(v, false);
      })
    );
    if (draft)
      editor.querySelector('.actions').append(
        action('Delete draft', () => {
          if (confirm('Delete this draft?')) {
            change((st) => {
              st.mail = st.mail.filter((m) => m.id !== id);
            });
            go('mail/Drafts');
          }
        })
      );
    panel.append(editor);
    return;
  }
  if (!msg.read)
    change((st) => {
      const m = st.mail.find((x) => x.id === id);
      if (m) m.read = true;
    });
  panel.append(
    el('h3', msg.subject),
    el('p', 'From ' + msg.from + ' · To ' + msg.to),
    el('p', dateLabel(msg.date)),
    el('p', msg.body, 'prose')
  );
  const controls = [
    link(
      'Create follow-up task',
      campusURL('tasks/new', { title: 'Follow up: ' + msg.subject }),
      'button-link'
    )
  ];
  controls.push(
    action(msg.starred ? 'Remove star' : 'Star message', () => {
      change((st) => {
        const mail = st.mail.find((m) => m.id === id);
        if (mail) mail.starred = !msg.starred;
      });
      refresh();
    })
  );
  if (msg.link) controls.push(open('Open related item', msg.link));
  if (msg.folder !== 'Sent') {
    controls.push(open('Reply', 'mail/' + id + '/reply'));
    const folder = msg.folder === 'Archive' ? 'Inbox' : 'Archive';
    controls.push(
      action(folder === 'Inbox' ? 'Move to inbox' : 'Archive', () => {
        change((st) => {
          const m = st.mail.find((x) => x.id === id);
          if (m) m.folder = folder;
        });
        go('mail/' + folder);
      })
    );
    controls.push(
      action('Mark unread', () => {
        change((st) => {
          const m = st.mail.find((x) => x.id === id);
          if (m) m.read = false;
        });
        go('mail/' + msg.folder);
      })
    );
  }
  toolbar(...controls, open('Back to folder', 'mail/' + msg.folder));
}
