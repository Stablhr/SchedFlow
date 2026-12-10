# Step 2: Boards and Tasks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A manager creates boards, assigns tasks to employees with the Assign task form, sees each board as a four-column kanban with owner and priority filters, opens a task to edit, reassign or archive it, and sees its history.

**Architecture:** New `Board`, `Task` and `ActivityEvent` models follow step 1's routes → controllers → services → repositories layering. Every route is manager-only in this step (`requireAuth, loadMember, requireRole('manager')`); the employee side opens in step 3. Every query is scoped by `req.member.workspaceId`. A small `GET /api/members` lists the workspace's active employees for the assignee picker.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest 30 + ts-jest + Supertest (repository mocks, like `backend/tests/invite.routes.test.ts`), Next.js 16 App Router, TanStack Query 5, shadcn/ui.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` (sections 6.1, 6.2, 6.3, 6.5 Boards and Assign task, 7 step 2)

## Global Constraints

- Same layering and style as step 1: Zod DTO + `validate()` on every body, `ApiError(status, ErrorCodes.X, message)`, only repositories touch Mongoose models, controllers wrap responses in a named key (`{board}`, `{boards}`, `{task}`, `{tasks}`, `{members}`).
- `workspaceId` always comes from `req.member`, never from body, params or query. A board, task or assignee id from another workspace behaves exactly like a missing one.
- Ids in URL params are checked with `isValidObjectId` (as in `invite.service.ts` `revoke`); a malformed id is 404 `NOT_FOUND`. Ids in bodies are validated in the Zod DTO as 24-hex strings (400 `VALIDATION_ERROR`).
- Assignee must be a user in the same workspace with `role: 'employee'` and `status: 'active'`; otherwise 400 `INVALID_ASSIGNEE`.
- `dueDate` travels as a `YYYY-MM-DD` string in both directions; stored as a `Date` at UTC midnight; impossible dates (`2026-02-30`) are 400 `VALIDATION_ERROR`.
- Limits: board name 1–60 chars, board description ≤ 300; task title 1–120, description ≤ 2000, checklist ≤ 20 items, each item text 1–200. Strings are trimmed.
- Priority `'low' | 'medium' | 'high'` (default `'medium'`); status values exactly as spec 6.2. New tasks start `not_started`.
- No hard delete anywhere. Archiving sets `archivedAt`. Archived boards and tasks are left out of every list. Archiving a board also archives its unarchived tasks.
- Changing an archived task (edit, reassign, archive) is 409 `TASK_ARCHIVED`. Creating a task on an archived or foreign board is 404 `NOT_FOUND`.
- Every task change writes an `ActivityEvent`: `created` on create, `reassigned` (meta `{from, to}`) on reassign, `edited` (meta `{fields: string[]}`) on edit, `archived` on archive. (`edited` and `archived` extend spec 6.2's type list.) Creating and editing update `lastActivityAt`.
- New routes use one new limiter `workspaceLimiter` (`makeLimiter`, 300 per 15 min) placed first in the chain.
- Colors come only from the theme tokens in `frontend/app/globals.css` (the Midnight theme: `bg-primary`, `bg-card`/`surface-card`, `text-muted-foreground`, `border-border`); no hard-coded colors like `bg-black` or hex values. This replaces spec 6.5's pink and near-black palette, which the team changed on 2026-12-09.
- Copy follows the prototype (spec 6.5): page titles "Make progress visible." (Boards) and "Give good work a clear start." (Assign task); columns Not started, In progress, Blocked, Done; in-progress cards with status `submitted` show "Awaiting review".
- No drag-and-drop.
- Commits follow Conventional Commits; no `Co-Authored-By` trailer for Claude.

## Review Focus

1. **Ids from another workspace** (board id in `POST /tasks`, task id in any `/tasks/:id` route, assignee id from another workspace) → 404 `NOT_FOUND` for board and task, 400 `INVALID_ASSIGNEE` for the assignee, and nothing is written. Tests in Tasks 1, 2 and 3.
2. **Assignee who is the manager, deactivated, or unknown** → 400 `INVALID_ASSIGNEE` on create and reassign. Tests in Tasks 2 and 3.
3. **Malformed ids** (`/api/tasks/abc`, `boardId: "abc"`) → 404 or 400, never 500. Tests in Tasks 1, 2 and 3.
4. **Archived things stay out of sight** → an archived board leaves the boards list and takes its tasks with it; an archived task leaves its board's list and can't be changed (409). Tests in Tasks 1 and 3.
5. **Due date round-trip** → `"2026-12-31"` comes back as `"2026-12-31"` whatever the server's timezone, and `"2026-02-30"` is rejected. Tests in Task 2.

---

## File Structure

Backend (`backend/`):
- Create `api/models/Board.model.ts`, `api/repositories/board.repository.ts`, `api/dtos/board.dto.ts`, `api/services/board.service.ts`, `api/controllers/board.controller.ts`, `api/routes/board.routes.ts`
- Create `api/models/Task.model.ts`, `api/models/ActivityEvent.model.ts`, `api/repositories/task.repository.ts`, `api/repositories/activity.repository.ts`, `api/dtos/task.dto.ts`, `api/services/task.service.ts`, `api/controllers/task.controller.ts`, `api/routes/task.routes.ts`
- Create `api/controllers/member.controller.ts`, `api/routes/member.routes.ts`
- Create `api/utils/dateOnly.ts` (`toDateOnly(date): string`, `fromDateOnly(s): Date`)
- Modify `api/routes/index.ts`, `api/constants/errorCodes.ts`, `api/middleware/rateLimit.ts`, `api/repositories/user.repository.ts` (`listActiveEmployees`)
- Tests: `tests/board.routes.test.ts`, `tests/task.service.test.ts`, `tests/task.routes.test.ts`

Frontend (`frontend/`):
- Create `lib/api/boardApi.ts`, `lib/api/taskApi.ts`, `lib/api/memberApi.ts`
- Create `app/(manager)/boards/page.tsx`, `components/boards/BoardPicker.tsx`, `components/boards/Kanban.tsx`, `components/boards/TaskCard.tsx`
- Create `app/(manager)/tasks/new/page.tsx`, `app/(manager)/tasks/[id]/page.tsx`, `components/tasks/TaskForm.tsx`
- Modify `app/(manager)/layout.tsx` (Assign task button top right), `lib/api/getFriendlyErrorMessage.ts` (new codes)

---

### Task 1: Boards API

**Files:**
- Create: `backend/api/models/Board.model.ts`, `backend/api/repositories/board.repository.ts`, `backend/api/dtos/board.dto.ts`, `backend/api/services/board.service.ts`, `backend/api/controllers/board.controller.ts`, `backend/api/routes/board.routes.ts`
- Modify: `backend/api/routes/index.ts`, `backend/api/constants/errorCodes.ts`, `backend/api/middleware/rateLimit.ts`
- Test: `backend/tests/board.routes.test.ts`

**Interfaces:**
- Consumes: `requireAuth`, `loadMember`, `requireRole` (step 1); `makeLimiter` pattern in `rateLimit.ts`.
- Produces:
  - `BoardDocument {workspaceId, name, description, archivedAt: Date | null, createdAt}`, collection `boards`, index `{workspaceId: 1, archivedAt: 1}`.
  - `boardRepository.findActiveInWorkspace(id, workspaceId): Promise<BoardDocument | null>` (Task 2 uses it to check a task's board).
  - `boardService.list(workspaceId)`, `create(member, dto)`, `update(workspaceId, id, dto)`, `archive(workspaceId, id)`.
  - `workspaceLimiter` exported from `rateLimit.ts`.
  - Error codes `INVALID_ASSIGNEE`, `TASK_ARCHIVED` added now (used in Tasks 2–3).
  - HTTP: `GET /api/boards` → 200 `{boards: [{id, name, description, taskCount}]}` (active boards, oldest first; `taskCount` = unarchived tasks); `POST /api/boards` → 201 `{board}`; `PATCH /api/boards/:id` → 200 `{board}`; `POST /api/boards/:id/archive` → 204. Board JSON: `{id, name, description}`.

- [ ] **Step 1: Write the failing route tests** in `tests/board.routes.test.ts`, using the same harness as `tests/invite.routes.test.ts` (real `app`, CSRF cookie + header, `jwt.sign` tokens, mocked `user`, `board` and `task` repositories). Cases:
  - `describe.each` over GET `/api/boards`, POST `/api/boards`, PATCH `/api/boards/507f1f77bcf86cd799439011`, POST `/api/boards/507f1f77bcf86cd799439011/archive`: no token → 401; admin token → 403; employee → 403.
  - Manager POST `{name: '  Website  '}` → 201, `body.board.name === 'Website'`, create called with `workspaceId: 'w1'`.
  - Manager POST `{name: ''}` → 400 `VALIDATION_ERROR`; `{name: 'x'.repeat(61)}` → 400.
  - Manager POST `{name: 'A', workspaceId: 'other'}` → board created with `workspaceId: 'w1'` (body value ignored).
  - Manager GET → 200 `{boards: [{id, name, description, taskCount: 3}]}`.
  - PATCH and archive with an id `findActiveInWorkspace` returns null for → 404 `NOT_FOUND`; with `abc` → 404 and the repository is not called.
  - Archive → 204, and the task repository's `archiveAllInBoard(boardId)` was called.

- [ ] **Step 2: Run and see them fail**

Run: `cd backend && npx jest tests/board.routes.test.ts -i`
Expected: FAIL (routes return 404).

- [ ] **Step 3: Implement** the model, repository (`listActive(workspaceId)`, `create`, `findActiveInWorkspace`, `update(id, patch)`, `archive(id)`), DTOs (`createBoardDto`, `updateBoardDto` with at least one field), service, controller, routes (`router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'))`), mount at `/boards` in `routes/index.ts`. `taskCount` comes from `taskRepository.countActiveByBoards(workspaceId)` returning `Map<boardId, count>`; add that and `archiveAllInBoard(boardId)` to a new `api/repositories/task.repository.ts` now with a minimal `Task.model.ts` (fields per Task 2's Interfaces), since Task 2 extends both.

- [ ] **Step 4: Run tests**

Run: `cd backend && npx jest -i && npx tsc --noEmit -p .`
Expected: all suites pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(boards): add board create, list, rename and archive API"
```

---

### Task 2: Members list, Task model and Assign task API

**Files:**
- Create: `backend/api/models/ActivityEvent.model.ts`, `backend/api/repositories/activity.repository.ts`, `backend/api/dtos/task.dto.ts`, `backend/api/services/task.service.ts`, `backend/api/controllers/task.controller.ts`, `backend/api/routes/task.routes.ts`, `backend/api/controllers/member.controller.ts`, `backend/api/routes/member.routes.ts`, `backend/api/utils/dateOnly.ts`
- Modify: `backend/api/models/Task.model.ts`, `backend/api/repositories/task.repository.ts`, `backend/api/repositories/user.repository.ts`, `backend/api/routes/index.ts`
- Test: `backend/tests/task.service.test.ts`, `backend/tests/task.routes.test.ts`

**Interfaces:**
- Consumes: `boardRepository.findActiveInWorkspace` (Task 1), `workspaceLimiter`, error codes from Task 1.
- Produces:
  - `TaskDocument` per spec 6.2 plus `archivedAt: Date | null`; `checklist: [{text, done}]`; indexes `{workspaceId: 1, boardId: 1, archivedAt: 1}` and `{workspaceId: 1, assigneeId: 1}`.
  - `ActivityEventDocument {workspaceId, taskId, actorId, type: 'created' | 'status_changed' | 'checklist_updated' | 'submitted' | 'verified' | 'sent_back' | 'reassigned' | 'edited' | 'archived', at, meta}`.
  - `userRepository.listActiveEmployees(workspaceId)` and `findActiveEmployee(id, workspaceId)`.
  - `toDateOnly(d: Date): string` (UTC `YYYY-MM-DD`), `fromDateOnly(s: string): Date` (UTC midnight).
  - `taskService.create(member, dto)`, `listByBoard(workspaceId, boardId)`, `get(workspaceId, id)` (Task 3 adds `update`, `reassign`, `archive`).
  - HTTP:
    - `GET /api/members` → 200 `{members: [{id, firstName, lastName, email}]}` (active employees, by first name).
    - `POST /api/tasks` body `{boardId, title, description?, assigneeId, dueDate, priority?, checklist?: [{text}], attachmentRequired?}` → 201 `{task}`.
    - `GET /api/tasks?boardId=` → 200 `{tasks: TaskSummary[]}`; missing or foreign `boardId` → 404.
    - `GET /api/tasks/:id` → 200 `{task: TaskDetail, history: [{id, type, at, actor: {id, name}, meta}]}` (newest first); works for archived tasks too.
  - `TaskSummary = {id, boardId, title, priority, status, dueDate, assignee: {id, name}, progress: {done, total}, selfAdded, lastActivityAt}`; `selfAdded` is `createdBy === assigneeId`.
  - `TaskDetail = TaskSummary & {description, checklist: [{text, done}], attachmentRequired, board: {id, name}, archivedAt}`.

- [ ] **Step 1: Write the failing service tests** in `tests/task.service.test.ts` (mock `task`, `board`, `user` and `activity` repositories):
  - `create` with a valid board and active employee → creates the task with `workspaceId` from the member, `createdBy` = manager id, `status: 'not_started'`, checklist items `done: false`, and writes one `created` event.
  - `create` when the board lookup returns null → 404 `NOT_FOUND`, nothing created.
  - `create` when `findActiveEmployee` returns null (manager, deactivated, other workspace) → 400 `INVALID_ASSIGNEE`, nothing created.
  - `create` with `dueDate: '2026-12-31'` stores `fromDateOnly` and the returned task has `dueDate: '2026-12-31'` (run under `process.env.TZ = 'Asia/Manila'` set at top of the file).
  - `get` with an id from another workspace → 404.

- [ ] **Step 2: Write the failing route tests** in `tests/task.routes.test.ts` (same harness as Task 1):
  - `describe.each` over GET `/api/members`, POST `/api/tasks`, GET `/api/tasks?boardId=507f1f77bcf86cd799439011`, GET `/api/tasks/507f1f77bcf86cd799439011`: no token → 401; admin → 403; employee → 403.
  - Manager POST with `dueDate: '2026-02-30'` → 400 `VALIDATION_ERROR`; with `boardId: 'abc'` → 400; with 21 checklist items → 400.
  - Manager GET `/api/tasks/abc` → 404, repository not called.
  - Manager GET `/api/tasks` without `boardId` → 400 `VALIDATION_ERROR`.

- [ ] **Step 3: Run and see them fail**

Run: `cd backend && npx jest tests/task.service.test.ts tests/task.routes.test.ts -i`
Expected: FAIL.

- [ ] **Step 4: Implement** the date helpers, models, repositories, DTOs (date regex `^\d{4}-\d{2}-\d{2}$` plus a refine that `toDateOnly(fromDateOnly(s)) === s`), service, controllers and routes; mount `/members` and `/tasks` in `routes/index.ts` with `workspaceLimiter, requireAuth, loadMember, requireRole('manager')`. The history endpoint resolves actor names with one `user` lookup per distinct actor id.

- [ ] **Step 5: Run tests**

Run: `cd backend && npx jest -i && npx tsc --noEmit -p .`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(tasks): add members list and assign task API with activity history"
```

---

### Task 3: Edit, reassign and archive tasks

**Files:**
- Modify: `backend/api/dtos/task.dto.ts`, `backend/api/services/task.service.ts`, `backend/api/controllers/task.controller.ts`, `backend/api/routes/task.routes.ts`, `backend/api/repositories/task.repository.ts`
- Test: `backend/tests/task.service.test.ts`, `backend/tests/task.routes.test.ts`

**Interfaces:**
- Consumes: everything Task 2 produces.
- Produces:
  - `PATCH /api/tasks/:id` body any of `{title, description, dueDate, priority, checklist: [{text, done}], attachmentRequired}` (at least one) → 200 `{task: TaskDetail}`; writes `edited` with `meta.fields` = the keys whose value changed; no event and no `lastActivityAt` change when nothing changed.
  - `POST /api/tasks/:id/reassign` body `{assigneeId}` → 200 `{task}`; writes `reassigned` with `meta {from, to}`; same assignee → 200 with no event.
  - `POST /api/tasks/:id/archive` → 204; writes `archived`.

- [ ] **Step 1: Write the failing service tests:**
  - `update` changing only `priority` → saves, event `edited` with `meta.fields: ['priority']`.
  - `update` with identical values → no save, no event.
  - `update`, `reassign` or `archive` on an archived task → 409 `TASK_ARCHIVED`.
  - `reassign` to an id `findActiveEmployee` rejects → 400 `INVALID_ASSIGNEE`, task unchanged.
  - `reassign` to a new active employee → event `reassigned` with `{from: 'e1', to: 'e2'}`.
  - `archive` → sets `archivedAt`, event `archived`.

- [ ] **Step 2: Write the failing route tests:**
  - `describe.each` over PATCH `/api/tasks/:id`, POST `/api/tasks/:id/reassign`, POST `/api/tasks/:id/archive`: no token → 401; admin → 403; employee → 403.
  - Manager on a task from another workspace (repository returns null) → 404 on all three, nothing saved.
  - Manager PATCH `{}` → 400 `VALIDATION_ERROR`; PATCH with `workspaceId` or `assigneeId` in the body → those keys ignored (task's workspace and assignee unchanged).

- [ ] **Step 3: Run and see them fail**

Run: `cd backend && npx jest tests/task.service.test.ts tests/task.routes.test.ts -i`
Expected: FAIL.

- [ ] **Step 4: Implement** the three service methods, DTOs, controllers and routes.

- [ ] **Step 5: Run tests**

Run: `cd backend && npx jest -i && npx tsc --noEmit -p .`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(tasks): let managers edit, reassign and archive tasks"
```

---

### Task 4: Boards page with kanban

**Files:**
- Create: `frontend/lib/api/boardApi.ts`, `frontend/lib/api/taskApi.ts`, `frontend/lib/api/memberApi.ts`, `frontend/app/(manager)/boards/page.tsx`, `frontend/components/boards/BoardPicker.tsx`, `frontend/components/boards/Kanban.tsx`, `frontend/components/boards/TaskCard.tsx`
- Modify: `frontend/lib/api/getFriendlyErrorMessage.ts`

**Interfaces:**
- Consumes: HTTP API from Tasks 1–3 (response keys exactly as listed there); `httpClient`, `getFriendlyErrorMessage`, `Button`, `Input`, `Label`, `surface-card`.
- Produces:
  - `boardApi.list/create/update/archive`, `taskApi.listByBoard/get/create/update/reassign/archive`, `memberApi.list`, each unwrapping its response key, with types `Board`, `TaskSummary`, `TaskDetail`, `HistoryItem`, `Member` mirroring the backend shapes.
  - Query keys: `['boards']`, `['tasks', boardId]`, `['task', id]`, `['members']` (Task 5 invalidates these).
  - URL `/boards?board=<id>` selects a board (default: first board).

- [ ] **Step 1: Build the page.** Title "Make progress visible.". `BoardPicker`: pill per board with its task count, active pill uses `bg-primary text-primary-foreground`; a "New board" pill opens an inline form (name, description). Selected board shows a "Board settings" control to rename and to archive (archive asks "Archive this board and its tasks?" with Confirm / Cancel, like the Team page's revoke). No boards → empty state "Create your first board" with the form.
- [ ] **Step 2: Kanban.** Four columns with counts: Not started, In progress, Blocked, Done (spec 6.3 mapping). Filters above: Owner (All + members) and Priority (All, High, Medium, Low), applied on the client. `TaskCard`: priority pill, title, progress line `done/total` (hidden when no checklist), "Awaiting review" when `submitted`, "Self-added" when `selfAdded`, owner name, due date as e.g. "Dec 31". Whole card links to `/tasks/<id>`. Empty column shows "No tasks".
- [ ] **Step 3: Map new error codes** in `getFriendlyErrorMessage`: `INVALID_ASSIGNEE` → "That person can't take tasks. Pick an active team member.", `TASK_ARCHIVED` → "This task is archived and can't be changed.".
- [ ] **Step 4: Verify**

Run: `cd frontend && npm run lint && npm run build`
Expected: 0 lint problems, build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(boards): add boards page with kanban and filters"
```

---

### Task 5: Assign task, task detail and the Assign task button

**Files:**
- Create: `frontend/app/(manager)/tasks/new/page.tsx`, `frontend/app/(manager)/tasks/[id]/page.tsx`, `frontend/components/tasks/TaskForm.tsx`
- Modify: `frontend/app/(manager)/layout.tsx`

**Interfaces:**
- Consumes: Task 4's API helpers, types and query keys.
- Produces: `TaskForm` props `{initial?: Partial<TaskFormValues>, boards, members, mode: 'create' | 'edit', submitting, error, onSubmit(values)}`; in edit mode the board and assignee fields are hidden (reassign is a separate control).

- [ ] **Step 1: Layout button.** Manager layout gets a top row above `children` with an "Assign task" button (primary, plus icon) linking to `/tasks/new`, right-aligned, on every manager page.
- [ ] **Step 2: Assign task page** (`/tasks/new?board=<id>` preselects the board). Title "Give good work a clear start.". Fields: Title*, Description, Board*, Assign to* (active members), Due date* (`<input type="date">` with `min` = today), Priority (default Medium), Checklist (add/remove rows, up to 20). Side panel "Make done clear": checkbox "Require an attachment when submitting" (`attachmentRequired`) and the note "Tasks with no update for 3 days are flagged as stalled.". No members → message "Invite someone from Team first." with a link to `/team` instead of the form. Native `<select>` and `<textarea>` styled with the same classes as `Input`. On success go to `/boards?board=<boardId>`.
- [ ] **Step 3: Task detail page** (`/tasks/[id]`). Shows title, board, assignee, due date, priority, status, description, checklist (read-only ticks), attachment-required note, and History (newest first, e.g. "Ana Reyes reassigned this from Ben to Carla · Dec 10, 3:04 PM"). Controls: Edit (opens `TaskForm` in edit mode), Reassign (select + Save), Archive (confirm "Archive this task?"). Archived task shows "Archived" and hides the controls. Not found → "This task doesn't exist or was removed." with a link back to Boards.
- [ ] **Step 4: Verify**

Run: `cd frontend && npm run lint && npm run build`
Expected: 0 lint problems, build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(tasks): add assign task form and task detail page"
```
