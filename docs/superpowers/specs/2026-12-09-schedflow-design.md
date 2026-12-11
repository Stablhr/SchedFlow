# SchedFlow design

Date: 2026-12-09
Visual style reference: Dribbble "Event Management Dashboard UI" by Outcrowd (see 6.5). Source of truth for screens and flows: the Figma prototype "SchedFlow" (flows: *Sign in & manager journey*, *Employee submission*, *Mobile submission*).

## 1. Intent

SchedFlow is a capstone project: a project management web app for small teams. A **manager** assigns tasks with a clear definition of "done", **employees** do the work and submit evidence, and the manager reviews and **verifies** it. The point is *accountability without surveillance*: the app records task activity only (status changes, checklist ticks, submissions), never screens, keystrokes, location or online presence. Product copy says this in several places ("Clarity, not surveillance", "Task activity, not online presence", "Completion is a confirmation, not a score").

Success: a manager and employees can run the full cycle (invite, assign, work, submit, review, verify) in a deployed app, and the Overview, Team, Boards and Reports pages match the prototype closely enough to demo.

## 2. Goals, non-goals, anti-goals

**Goals**
- Two roles: manager and employee, inside a workspace.
- The task cycle: `Not started → In progress → (Blocked) → Submitted → Verified`, with "send back" from Submitted to In progress.
- Overdue and Stalled flags computed from task data.
- Pages from the prototype: Overview, Team, Boards, Reports, Assign task, My tasks, Submit work, Review submission.
- Works on phones (responsive web).

**Non-goals (for now)**
- Email or push notifications for assignments, submissions or reviews.
- Several managers per workspace; employees in more than one workspace.
- Comments/chat on tasks, time tracking, recurring tasks, custom board columns.
- Native mobile app.

**Anti-goals (failure even if it works)**
- Any tracking beyond task activity (no screen capture, idle detection, location, "last seen online").
- Reports that rank or score people; Reports only count verified tasks.
- An employee seeing anyone else's tasks.

## 3. Constraints

- Build on the existing starter (express-next-auth-kit) already in the repo: Next.js 16 / React 19 / Tailwind 4 / shadcn/ui / TanStack Query frontend; Express 4 / Mongoose 8 / Zod backend; JWT cookies with refresh rotation, CSRF, rate limiting, Nodemailer.
- Keep the backend layering: routes → controllers → services → repositories, Zod DTOs, `ApiError` + error codes, friendly error messages on the frontend.
- Deploy on Vercel: uploaded files cannot live on the server's disk.
- Conventional Commits (`.github/COMMIT_CONVENTION.md`).

## 4. Approaches considered

1. **Feature by feature, each slice end to end (chosen).** Each step ships model + API + screens for one feature and is demoable on its own. Chosen because the user asked to go "feature to feature", every step leaves a working app if time runs out, and each step maps to one board card and one PR.
2. Backend first, then all screens. Clean API early, but nothing to show until late; risky for capstone check-ins.
3. All screens with fake data first, then wire up. Looks done fast, but every screen is built twice and the hard parts (permissions, review) come last.

## 5. Decisions made with the user

| Decision | Choice |
| --- | --- |
| Who uses it | Managers and employees (not managers only) |
| How managers get accounts | Self sign-up (existing kit flow); signing up creates their workspace |
| How employees get accounts | *(Updated 2026-12-10, see 6.6.)* Sign-up asks leader or employee. Employees join by an email invite (instant) or by the workspace's join code (leader approves) |
| Workspaces | One manager per workspace; each employee belongs to one workspace |
| Boards | Several boards per workspace; each task belongs to one board; columns are fixed |
| Build order | Feature by feature (section 7) |
| Who assigns | Only the manager assigns tasks to people; employees can add tasks for themselves only |
| Self-added tasks | Visible on the board and fully manageable by the manager, like any task |
| Changing tasks | Manager can edit, reassign and archive; no hard delete; no drag-and-drop |

## 6. Design

### 6.1 Roles and access

- **Manager**: owns one workspace; full access to its boards, tasks, team and reports.
- **Employee**: sees only tasks assigned to them, can update progress/status on their own tasks and submit work. Cannot see other people's tasks, Team, Boards (manager view) or Reports.
- **Admin**: *(removed 2026-12-11 at the user's request)* the kit's built-in admin account, seed script and `/admin/dashboard` were deleted; there is no system-owner role.

Every task/board/member query is scoped by the signed-in user's `workspaceId` on the server; employee queries are additionally scoped by `assigneeId = me`. Never trust a workspace id from the client.

**Deactivating an employee** *(builder's call, made by Claude)*: blocks sign-in and revokes their refresh sessions; their open tasks stay assigned and show a "needs reassigning" flag to the manager; the manager can reactivate them (same account, same email); their verified tasks still count in past Reports.

### 6.2 Data model (new or changed)

- **User** (existing model, extended): add `role: 'manager' | 'employee'`, `workspaceId`, `status: 'active' | 'deactivated'`. The JWT stays as the kit issues it; a `loadMember` middleware reads `role`, `workspaceId` and `status` from the database on each request, so deactivation and role changes apply immediately.
- **Workspace**: `name`, `ownerId` (manager), `joinCode` (unique, resettable), timestamps. Created at manager sign-up (sign-up form adds "Workspace name").
- **User.joinRequest** *(added 2026-12-10)*: `{workspaceId, requestedAt, declinedAt?}` — an employee's single pending (or declined) join request; cleared on approval.
- **Invite**: `workspaceId`, `email`, `firstName`, `lastName`, `tokenHash`, `expiresAt` (7 days), `acceptedAt`, `revokedAt`. Store only a hash of the token.
- **Board**: `workspaceId`, `name`, `description?`, `archivedAt?`.
- **Task**: `workspaceId`, `boardId`, `title`, `description`, `assigneeId`, `createdBy`, `dueDate`, `priority: 'low' | 'medium' | 'high'`, `status: 'not_started' | 'in_progress' | 'blocked' | 'submitted' | 'verified'`, `checklist: [{text, done}]`, `attachmentRequired: boolean`, `blockedReason?`, `lastActivityAt`, `submittedAt?`, `verifiedAt?`, `verifiedBy?`.
- **Submission**: `taskId`, `employeeId`, `summary` (required), `attachments: [{url, publicId, name, size, mimeType}]`, `createdAt`, `review: {decision: 'verified' | 'sent_back', note?, reviewedBy, reviewedAt}?`. A task can have several submissions (after send-back); the latest one is the open one.
- **ActivityEvent**: `workspaceId`, `taskId`, `actorId`, `type` (created, status_changed, checklist_updated, submitted, verified, sent_back, reassigned), `at`, `meta`. Feeds "last activity" and the task history the employee and manager both see.

### 6.6 Joining a workspace *(added 2026-12-10, decided with the user)*

- **Sign-up** asks "I'm a leader / I'm an employee". Leaders give a workspace name and become its manager, as before. Employees give no workspace name and, after verifying their email, land on **Join a workspace** (code box) until they belong to one.
- **Join code**: each workspace has one join code (6 characters from an unambiguous alphabet, shown as `XXX-XXX`) that the leader shares with the team. The leader sees it on the Team page and can **Reset code**; the old code stops working at once, requests already sent stay.
- **Join requests**: entering a valid code sends a request; the employee sees "Waiting for your leader to approve" and can cancel. One request at a time (a new code replaces the old request). The leader sees **Join requests** on the Team page with Approve / Decline. Approve makes them a member immediately; Decline shows them "Your request was declined" and lets them try a code again.
- **Email invites** join instantly (the leader chose the person). The invite email's button leads to the accept page: a person with no account creates one there (as before) and lands in the workspace; a person with an account signs in and then joins.
- **One workspace per employee** still holds. An employee already in a workspace, or any leader, cannot accept an invite or send a join request: they see "Leave your current workspace first". Employees get **Leave workspace**; their open tasks stay with the leader (shown as needing reassignment once step 6 adds that flag).
- No emails to the leader about new requests (notifications stay a non-goal).

### 6.3 Status and flags

- Kanban columns map from status: Not started → `not_started`; In progress → `in_progress` and `submitted` (card shows "Awaiting review"); Blocked → `blocked`; Done → `verified`.
- **Overdue**: `dueDate < today` and status is not `submitted` or `verified`.
- **Stalled**: status `in_progress` or `not_started` and `lastActivityAt` older than 3 days.
- Flags are computed when reading, not stored.
- **Only the manager assigns tasks to people.** An employee may create a task **for themselves only** (to capture an idea so they don't forget it): they pick a board, fill the same fields as Assign task, and the assignee is always them. The server rejects an employee setting any other assignee or reassigning any task.
- Self-added tasks are normal workspace tasks: they show on the board with a "Self-added" label, follow the same status cycle and review, count in Overview and Reports once verified, and the manager can see, edit, reassign and archive them like any other task. `Task.createdBy` tells the two apart.
- After assigning, the manager can **edit** (title, description, due date, priority, checklist, attachment required), **reassign** to another active employee (logs a `reassigned` event), and **archive** (hidden from boards and counters, history kept). No hard delete.
- No drag-and-drop on the kanban. Status changes happen through buttons on the task, so nothing reaches Done without a review.
- Only the manager moves a task to `verified`. Employees move their own tasks between `not_started`, `in_progress`, `blocked`, and to `submitted` via Submit work.

### 6.4 Files

- Evidence files are uploaded to a cloud file store (Cloudinary unless the team prefers another), not the server disk. The team creates the account; its keys go in backend `.env`.
- Files are **private** (Cloudinary `authenticated` delivery). The server checks access (the task's assignee or the workspace manager) and returns a short-lived signed link; never store or expose public URLs. *(Builder's call, made by Claude.)*
- Limits: 10 MB per file, up to 5 files per submission, types PDF, PNG, JPG, DOCX, XLSX. Validate size and type on the server.
- A submission needs a work summary; an attachment is optional unless the manager ticked "attachment required" when assigning.

### 6.5 Pages

**Visual style** follows the reference UI chosen by the team: Dribbble shot "Event Management Dashboard UI" by Outcrowd (https://dribbble.com/shots/27123985-Event-Management-Dashboard-UI). Use it as style inspiration, not a copy: light, airy surfaces with a soft pink-to-lilac gradient background, white cards with large rounded corners and soft shadows, pill-shaped tabs and filters, black (near-black) primary buttons and active pills, small round icon buttons, clean sans-serif type, generous spacing. **Color update (2026-12-09):** the team replaced the pink-to-lilac and near-black palette with the "Midnight" theme: cool gray-blue background, dark slate sidebar, blue primary buttons and active pills; the layout style above still applies. SchedFlow keeps its own name and wordmark. A dark appearance remains a step 8 nice-to-have. **Screens, flows, content and wording** still follow the Figma prototype. Manager sidebar: Overview, Team, Boards, Reports; an "Assign task" button sits top right on every manager page. Contents, as read from the prototype:

- **Sign-in**: left brand panel ("Less chasing. More clarity.", "Accountability without surveillance" note), right form. Copy: "Your account determines your role and access."
- **Overview** ("Your team, in the flow."): four counters — *Active tasks* (not verified, with member count), *Verified last week*, *Overdue tasks*, *Awaiting review*. *Needs your attention*: overdue and stalled tasks, overdue first, then by oldest last activity; each row shows title, assignee, due date, last update, flag. *Ready to review*: latest submission with title, employee, time, summary excerpt, attachment name, "Review submission" button, plus count of others. *Team pulse*: one card per member with active task count and last update time; "View team" link.
- **Team** ("A team view, not a check-in."): table with Team member (name, active task count), Current task (most recently active open task), Progress (checklist done/total), Status, Last task activity. Filters: status, search by name. Footer note "Task activity, not online presence."
- **Boards** ("Make progress visible."): board picker with task count, filters by owner and priority, four columns with counts. Cards show priority, title, progress line, flags (Stalled · N days, Overdue, Awaiting review, Verified), owner, due date.
- **Reports** ("A simple view of work completed."): week range picker (default last week), Export CSV; counters *Verified tasks*, *Team members*, *Pending reviews* (not counted); bar chart "Verified completions by employee", counted by verification date, including members with 0.
- **Assign task** ("Give good work a clear start."): title*, description, assign to*, due date*, priority, checklist; side panel "Make done clear" with the required-evidence setting (`attachmentRequired`) and the note that stalled flags appear after 3 days without an update.
- **Review submission**: task, employee, summary, attachments (signed links), checklist state, history; buttons Verify and Send back (note required for send back).
- **My tasks** (employee, "A little focus goes a long way."): "Your work. Shared visibility." note; chips Active / Awaiting review / Overdue counts; *Your next steps*: open tasks sorted overdue first, then by due date; each row has the next action button (Submit work when in progress, View submission when awaiting review, View task otherwise).
- **Submit work**: modal/sheet with task title, checklist count and due date, work summary*, file attachments, "Submit for review" and "Keep working". Same flow full-screen on phones.

## 7. Build order (one slice = one card = one PR)

1. **Roles and workspace**: `role`/`workspaceId` on users, Workspace model, sign-up creates workspace, role-based redirects (manager → Overview, employee → My tasks), invite create/list/revoke, accept-invite page that sets password.
2. **Boards and tasks**: board CRUD, Assign task form (title, description, assignee, due date, priority, checklist, attachment required), edit / reassign / archive task (manager only), kanban per board with owner/priority filters, task detail.
3. **Employee side**: My tasks with next steps, "Add task for myself", status updates, checklist ticks, Submit work (summary + files), activity history.
3b. **Joining** *(added 2026-12-10)*: leader/employee choice at sign-up, join code with reset, join requests with approve/decline, invites for existing accounts, leave workspace (section 6.6).
4. **Review**: Ready-to-review list, Review submission page, verify or send back with a note, Overdue/Stalled flags everywhere.
5. **Overview**: the four counters, Needs your attention, Ready to review, Team pulse.
6. **Team**: member table (current task, progress, status, last task activity), search and status filter, invite and deactivate members.
7. **Reports**: verified tasks per employee for a chosen week, totals, CSV export.
8. **Polish**: landing/sign-in matching the prototype, phone layouts (mobile submission flow), dark appearance, demo seed data, README update.

Each slice includes backend tests (Jest + Supertest) for its permission rules: an employee cannot read or change another employee's task, an employee can create tasks only with themselves as assignee and can never reassign, and nobody can reach another workspace's data.

## 8. Left to the builder

- Exact API paths and DTO shapes, following the kit's style.
- Component breakdown and which shadcn/ui pieces to use.
- How "progress" is shown (checklist done/total by default).
- Week boundaries for Reports (Monday–Sunday, local time of the manager by default).
