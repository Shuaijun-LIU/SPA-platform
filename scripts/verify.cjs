const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

async function main() {
  const base = process.argv[2];
  const screenshots = process.argv[3];
  const browser = await chromium.launch({ args: ['--disable-gpu'] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 }
    });
    page.setDefaultTimeout(7000);
    const errors = [],
      requests = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => requests.push([r.method(), r.url()]));
    const visit = (route) => page.goto(base + 'campus.html#' + route);
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click();
    const follow = (name) =>
      page.getByRole('link', { name, exact: true }).first().click();
    const fill = (name, text) =>
      page.getByLabel(name, { exact: true }).fill(text);
    const show = (text) =>
      page.getByText(text, { exact: true }).first().waitFor();
    const ask = async (text) => {
      await fill('Your question', text);
      await page.getByLabel('Your question', { exact: true }).press('Enter');
    };
    const date = (offset) =>
      page.evaluate((n) => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return (
          d.getFullYear() +
          '-' +
          String(d.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(d.getDate()).padStart(2, '0')
        );
      }, offset);
    const shot = async (name) => {
      if (screenshots) {
        await fs.mkdir(screenshots, { recursive: true });
        await page.screenshot({
          path: screenshots + '/' + name + '.png',
          animations: 'disabled',
          fullPage: name === 'home'
        });
      }
    };
    const save = async (name) => {
      const download = page.waitForEvent('download');
      await click(name);
      const item = await download;
      return fs.readFile(await item.path(), 'utf8');
    };
    const attach = (name, file, data, mimeType = 'text/plain') =>
      page
        .getByLabel(name, { exact: true })
        .setInputFiles({ name: file, mimeType, buffer: Buffer.from(data) });

    await page.goto(base);
    await page
      .getByRole('heading', { level: 1, name: 'Campus life, in one place.' })
      .waitFor();
    assert.doesNotMatch(
      await page.locator('body').innerText(),
      /Boston University|\bBU\b/i
    );
    assert.ok(
      await page
        .locator('.brand img')
        .evaluate((img) => img.complete && img.naturalWidth > 0)
    );
    assert.ok(
      await page
        .locator('.landing-image img')
        .evaluate((img) => img.complete && img.naturalWidth > 0)
    );
    await page.locator('.area img').evaluateAll(async (images) => {
      for (const img of images) img.loading = 'eager';
      await Promise.all(images.map((img) => img.decode()));
    });
    await shot('home');
    await follow('Open workspace');
    await page.getByRole('heading', { name: 'Coming up' }).waitFor();
    await shot('workspace');

    await follow('Add task');
    await fill('Title', 'Read workshop materials');
    await page.getByLabel('Priority').selectOption('High');
    await click('Save task');
    await show('Read workshop materials');
    await page.reload();
    await show('Read workshop materials');
    await visit('agenda');
    await show('Read workshop materials');
    await follow('Next week');
    await follow('This week');
    await follow('Add event');
    await fill('Title', 'Meet study partners');
    await fill('Start time', '16:00');
    await fill('End time', '17:30');
    await click('Save event');
    await show('Meet study partners');
    await follow('Month view');
    await page.locator('.month-grid .month-cell[aria-current]').waitFor();
    await show('Meet study partners');
    await follow('Next month');
    await page.locator('.month-grid .month-cell[aria-current]').waitFor();
    await follow('Previous month');
    await show('Meet study partners');
    await shot('month');
    await follow('Week view');
    const calendar = await save('Export calendar');
    assert.ok(
      calendar.includes('SUMMARY:Meet study partners') &&
        calendar.includes('SUMMARY:Read workshop materials')
    );
    await visit('notes/new');
    await fill('Title', 'Group meeting notes');
    await fill('Note', 'Bring the prototype for testing.');
    await click('Save note');
    await fill('Search notes', 'prototype');
    await show('Group meeting notes');

    await visit('timetable/new');
    await fill('Course', 'Weekly studio');
    await fill('Location', 'Room 4');
    await click('Save class');
    await show('This class overlaps another meeting.');
    await fill('Start', '08:00');
    await fill('End', '09:30');
    await click('Save class');
    await show('Weekly studio');
    console.log(
      'PASS editable planner, task persistence, notes search, calendar export, timetable overlap'
    );

    const eventDate = (await date(2)).replaceAll('-', '');
    const ics = (title) =>
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'UID:spa-e2e-1',
        'DTSTART;VALUE=DATE:' + eventDate,
        'SUMMARY:' + title,
        'DESCRIPTION:Canvas example',
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
    await visit('canvas/import');
    await attach(
      'Calendar file',
      'canvas.ics',
      ics('Design review'),
      'text/calendar'
    );
    await click('Import dates');
    await show(
      '1 added, 0 updated and 0 unsupported or canceled entries skipped.'
    );
    await attach(
      'Calendar file',
      'canvas.ics',
      ics('Design review updated'),
      'text/calendar'
    );
    await click('Import dates');
    await show(
      '0 added, 1 updated and 0 unsupported or canceled entries skipped.'
    );
    await visit('agenda');
    await show('Design review updated');
    await visit('canvas/new');
    await fill('Title', 'Design reflection');
    await fill('Course', 'Design Studio');
    await click('Save coursework');
    await follow('Prepare submission');
    await fill('Response', 'My reflection draft.');
    await attach('Attachment', 'reflection.txt', 'Attached reflection');
    await click('Save local submission');
    await show('My reflection draft.');
    assert.equal(await save('Download reflection.txt'), 'Attached reflection');
    await visit('canvas');
    await page.getByLabel('Coursework status').selectOption('Completed');
    await show('Design reflection');
    console.log(
      'PASS Canvas import and deduplication, calendar integration, editable assignment and submission attachment'
    );

    await visit('requests/new');
    await fill('Title', 'Spring field trip');
    await fill('Reason', 'Visit the student exhibition.');
    await click('Save draft');
    await click('Submit in demo');
    await click('Simulate review');
    page.once('dialog', (d) => d.accept('Add the expected arrival time.'));
    await click('Return for changes');
    await follow('Edit draft');
    await fill('Reason', 'Arrive at 9 AM to visit the exhibition.');
    await click('Save draft');
    await click('Submit in demo');
    await click('Simulate review');
    await click('Simulate approval');
    await show('Course approval · Approved');
    await visit('expenses');
    await fill('Term budget (USD)', '100');
    await click('Set budget');
    await follow('New reimbursement');
    await fill('Title', 'Poster supplies');
    await fill('Business purpose', 'Student exhibition.');
    await fill('Amount (USD)', '21.50');
    await click('Save draft');
    await click('Submit in demo');
    await show(
      'Attach a receipt or add a receipt reference before submitting.'
    );
    await follow('Edit draft');
    await attach('Receipt file', 'receipt.txt', 'Poster supplies receipt');
    await click('Save draft');
    assert.equal(await save('Download receipt.txt'), 'Poster supplies receipt');
    await click('Submit in demo');
    await click('Simulate review');
    await click('Simulate approval');
    await click('Simulate payment');
    await show('Travel · $21.50 · Reimbursed');
    await page.getByText('History', { exact: true }).click();
    await shot('expense');
    await visit('expenses');
    await show('Term budget: $100.00 · Available after approvals: $78.50');
    console.log(
      'PASS application revision, reimbursements and receipt validation, budget updates'
    );

    await visit('mail');
    await fill('Search mail', 'Poster supplies');
    await show('Poster supplies · Reimbursed');
    await follow('Read');
    await click('Star message');
    await visit('mail/Starred');
    await show('Poster supplies · Reimbursed');
    await follow('Read');
    await follow('Create follow-up task');
    assert.match(
      await page.getByLabel('Title', { exact: true }).inputValue(),
      /^Follow up: Poster supplies/
    );
    await click('Save task');
    await visit('mail/compose');
    await fill('To', 'student@campus.example');
    await fill('Subject', 'Invitation');
    await fill('Message', 'Join the study group.');
    await click('Save draft');
    await follow('Edit');
    await click('Send in demo');
    await show('Invitation');
    await visit('clubs/new');
    await fill('Club name', 'Running Club');
    await fill('Event', 'Practice run');
    await fill('Location', 'Campus field');
    await fill('Date', await date(3));
    await click('Save club event');
    await page
      .locator('article')
      .filter({ hasText: 'Running Club' })
      .getByRole('button', { name: 'RSVP', exact: true })
      .click();
    await visit('agenda');
    await show('Practice run');
    console.log(
      'PASS mail search, mail-to-task, draft and local send, custom club event and RSVP'
    );

    await visit('courses/web');
    await show('90.0%');
    await follow('Add result');
    await fill('Assessment', 'Midterm');
    await fill('Points earned', '75');
    await fill('Points possible', '100');
    await fill('Course weight (%)', '95');
    await click('Save result');
    await show('Course assessment weights may total at most 100%.');
    await fill('Course weight (%)', '30');
    await click('Save result');
    await show('78.8%');
    await follow('New course note');
    assert.equal(
      await page.getByLabel('Course or tag', { exact: true }).inputValue(),
      'CS 601'
    );
    await fill('Title', 'Midterm corrections');
    await fill('Note', 'Review weighted calculations.');
    await click('Save note');
    await visit('courses/web');
    await show('Midterm corrections');
    await shot('course');
    await visit('files');
    await show('Poster supplies');
    await show('Design reflection');
    await follow('Add document');
    await fill('Document title', 'Enrollment letter');
    await page.getByLabel('Category', { exact: true }).selectOption('Personal');
    await attach('File', 'letter.txt', 'Enrollment confirmed.');
    await click('Save document');
    await show('Enrollment letter');
    await page.keyboard.press('/');
    await fill('Search the workspace', 'Enrollment');
    await follow('Open');
    await page.getByRole('heading', { name: 'Enrollment letter' }).waitFor();
    assert.equal(await save('Download'), 'Enrollment confirmed.');
    await page.goto(base + 'chat.html');
    await ask('What are my grades for CS 601?');
    await page.locator('.message.bot').last().getByText(/78.8%/).waitFor();
    console.log(
      'PASS course linkage, weighted grades, attachment collection, search shortcut, and assistant grade query'
    );

    await page.goto(base + 'chat.html');
    await ask('Add task: Email the project group');
    await click('Add task');
    assert.match(
      await page.locator('.message.bot').last().innerText(),
      /Task added\./
    );
    await ask('Complete task: Email the project group');
    await click('Complete task');
    assert.match(
      await page.locator('.message.bot').last().innerText(),
      /Task completed\./
    );
    await ask('Plan event: Team lunch');
    await follow('Open event form');
    assert.equal(
      await page.getByLabel('Title', { exact: true }).inputValue(),
      'Team lunch'
    );
    await visit('account');
    await fill('Preferred name', 'Jordan');
    await click('Save changes');
    const backup = await save('Download workspace backup');
    const json = JSON.parse(backup);
    assert.equal(json.profile.preferred, 'Jordan');
    assert.equal(
      json.tasks.find((t) => t.title === 'Email the project group').done,
      true
    );
    assert.equal(json.expenses[0].status, 'Reimbursed');
    assert.ok(json.files.some((f) => f.title === 'Enrollment letter'));
    assert.ok(json.grades.some((g) => g.title === 'Midterm'));
    page.once('dialog', (d) => d.accept());
    await click('Reset sample workspace');
    assert.equal(
      await page.getByLabel('Preferred name', { exact: true }).inputValue(),
      'Alex'
    );
    await follow('Restore backup');
    await attach(
      'SPA backup',
      'broken.json',
      '{"version":1}',
      'application/json'
    );
    await click('Restore workspace');
    await show('Choose a valid backup exported from SPA.');
    await attach(
      'SPA backup',
      'spa-workspace.json',
      backup,
      'application/json'
    );
    page.once('dialog', (d) => d.accept());
    await click('Restore workspace');
    assert.equal(
      await page.getByLabel('Preferred name', { exact: true }).inputValue(),
      'Jordan'
    );
    await visit('agenda');
    await show('Practice run');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('canvas');
    await shot('mobile');
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    );
    await page.goto(base + 'chat.html');
    await click('Get Some Advice');
    await page.keyboard.press('Escape');
    await ask('Give me my daily briefing');
    await page
      .locator('.message.bot')
      .last()
      .getByText(/unread emails/)
      .waitFor();
    await shot('assistant');
    const legacy = JSON.parse(backup);
    delete legacy.courses;
    delete legacy.grades;
    delete legacy.files;
    await visit('account/restore');
    await attach(
      'SPA backup',
      'spa-older-workspace.json',
      JSON.stringify(legacy),
      'application/json'
    );
    page.once('dialog', (d) => d.accept());
    await click('Restore workspace');
    await page.getByLabel('Preferred name', { exact: true }).waitFor();
    assert.equal(
      await page.getByLabel('Preferred name', { exact: true }).inputValue(),
      'Jordan'
    );
    await visit('courses');
    await show('CS 601 · Course details');
    console.log(
      'PASS older backup retains profile and links its existing coursework to a course'
    );
    assert.deepEqual(errors, []);
    assert.ok(
      requests.every(
        ([method, url]) => method === 'GET' && url.startsWith(base)
      ),
      JSON.stringify(
        requests.filter(([m, u]) => m !== 'GET' || !u.startsWith(base))
      )
    );
    console.log(
      'PASS assistant write confirmations, form deep links, backup/restore and validation, mobile, static-only requests'
    );
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
