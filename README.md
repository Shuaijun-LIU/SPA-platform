# Student Personal Agent

Student Personal Agent (SPA) is a personal workspace for student life. Use the workspace to plan classes, manage coursework, track reimbursements, write notes, and keep up with campus events. The assistant reads your workspace and can add or complete tasks after you confirm.

[Open SPA](https://shuaijun-liu.github.io/SPA-platform/)

## What you can do

| Workspace | Actions |
| --- | --- |
| Overview | Open upcoming events, overdue work, unread mail and active applications from one page |
| Calendar and timetable | Browse week and month views, add events, check weekly class conflicts, and export the displayed period to iCalendar |
| Tasks and notebook | Organize deadlines by priority, complete or reopen tasks, and create and search notes |
| Courses | Maintain course details and view linked notes, coursework and a weighted gradebook |
| Coursework | Import a Canvas calendar file, add and edit assignments, record deadlines, and save a local submission with an attachment |
| Inbox | Search mail, compose and save drafts, simulate sending, star and archive messages, and create follow-up tasks from mail |
| Applications and expenses | Attach supporting files, submit, track review and revisions, simulate approval or payment, and check the remaining budget |
| Clubs | Add club events, manage membership and RSVP, and sync attendance with the calendar |
| Documents and search | Find coursework, application and reimbursement attachments together; add local files or search across records |
| Account | Edit the student profile, control inbox notifications, export a backup and restore it |

The sample workspace and your edits are stored in the current browser. Read, create, edit, filter, import and export work with local data. School mail delivery, Canvas submissions, institutional approval and reimbursement payment use the demo workflow. Canvas calendar files can be read directly from your device.

[Detailed workflows, storage format, tests and release instructions](docs/workspace.md)

## Local preview

```sh
preview=$(mktemp -d)
python3 scripts/build.py "$preview/SPA-platform"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$preview"
```

Open `http://127.0.0.1:8000/SPA-platform/`. The production site uses the same static output on GitHub Pages, with no runtime build step.

## License

The project code is licensed under [AGPL-3.0-only](LICENSE). Playfair Display is provided under the [SIL Open Font License 1.1](site/fonts/OFL.txt). Photo credits and other asset terms are listed in [Notices](NOTICE).
