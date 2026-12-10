# Step 3: Employee Side Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Employees see and work their own tasks: My tasks with next steps, "Add task for myself", status updates, checklist ticks, Submit work (summary + private files), and activity history.

**Architecture:** A separate employee router at `/api/my` (guarded by `requireRole('employee')`) reuses `taskService` with assignee scoping, so the manager router stays unchanged. Files go from the browser straight to Cloudinary using a server-signed upload (the backend runs on Vercel, whose ~4.5 MB request limit rules out proxying 10 MB files); the server then checks each uploaded file's real size, type and folder with Cloudinary before saving the submission. Files are `authenticated` (private) and only reachable through short-lived signed links the server issues after an access check.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, `cloudinary` Node SDK (new dependency), Jest + Supertest; Next.js 16, TanStack Query 5, shadcn.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` (sections 2, 6.1–6.5, 7 step 3)

## Global Constraints

- Every query is scoped by `req.member.workspaceId`; every `/api/my` task query is additionally scoped by `assigneeId = req.member.userId`. Another employee's task, another workspace's task, an archived task, or a malformed id → **404** `NOT_FOUND` (never 403, so ids don't leak).
- `/api/my/*` routes: `workspaceLimiter, requireAuth, loadMember, requireRole('employee')`. The upload-signing route also gets `uploadLimiter`.
- An employee creates tasks for themselves only: `POST /api/my/tasks` body is `createTaskDto` without `assigneeId`, **strict** — any `assigneeId` (or other unknown key) → 400 `VALIDATION_ERROR`. The server sets `assigneeId = createdBy = me`. Employees have no reassign route.
- Employee status moves: between `not_started`, `in_progress`, `blocked` only; to `submitted` only via a submission, only from `in_progress`. From `submitted`/`verified` any status change, checklist tick or submission → 409 `INVALID_TRANSITION`.
- `blocked` needs `blockedReason` (trimmed, 1–300 chars); leaving `blocked` clears it.
- Every employee change sets `task.lastActivityAt = now` and writes one ActivityEvent: `status_changed` `{from, to, reason?}`, `checklist_updated` `{text, done}`, `submitted` `{submissionId, files: n}`. No-op changes (same status, same done value) write nothing and return 200.
- Files: max **10 MB** each (10 * 1024 * 1024 bytes), max **5** per submission, formats **pdf, png, jpg, docx, xlsx** (Cloudinary reports JPEG as `jpg`). Checked in the browser for UX **and** on the server against Cloudinary's own record (never the client's claims).
- Uploaded files live in folder `schedflow/<workspaceId>/<taskId>` with delivery type `authenticated`. Never store or return a public URL. Signed links expire after **5 minutes**.
- Submission summary: trimmed, 1–2000 chars, required. If `task.attachmentRequired` and no files → 400 `ATTACHMENT_REQUIRED`.
- New env vars (optional, all three or none): `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. When missing, signing and link routes → 503 `UPLOADS_NOT_CONFIGURED`; summary-only submissions still work. Add them to `backend/.env.example` with empty values. Never print their values.
- New error codes: `INVALID_TRANSITION`, `ATTACHMENT_REQUIRED`, `INVALID_ATTACHMENT`, `UPLOADS_NOT_CONFIGURED`.
- Copy (exact): page heading "A little focus goes a long way."; note "Your work. Shared visibility."; chips "Active", "Awaiting review", "Overdue"; section "Your next steps"; row buttons "Submit work" (in progress), "View submission" (submitted), "View task" (otherwise); sheet buttons "Submit for review" and "Keep working"; field label "Work summary".
- Theme tokens only (no `bg-black`, no raw hex in components). No drag-and-drop.
- Overdue (client-side here; step 4 adds server flags): `dueDate < localToday()` and status not `submitted`/`verified`. A task due today is not overdue.
- Commits: conventional (`feat:`, `fix:`, `test:` …). No `Co-Authored-By` trailer, no Claude attribution.
- Tests run with `npx jest -i` from `backend/` (parallel runs flake on this OneDrive path).

## Review Focus

1. **Employee guesses another task's id** (a teammate's, another workspace's, archived): every `/api/my/tasks/:id*` route and the attachment-link route must answer 404 with nothing leaked. Tests in Task 1, 2, 3.
2. **Spoofed attachment**: a client sends a `publicId` from another task's folder, a file that doesn't exist, an 11 MB file, or a `.exe` renamed in the payload → 400 `INVALID_ATTACHMENT`, no submission saved, task status unchanged. Tests in Task 3.
3. **Double click on "Submit for review"**: the second request finds status `submitted` → 409, only one Submission exists. Test in Task 3; button disabled while pending in Task 5.
4. **Manager edits the checklist while the employee has ticked items**: ticks on items whose text is unchanged survive the edit. Test in Task 2.
5. **Due today in Manila (UTC+8)**: not overdue on My tasks; due yesterday is. Test via the pure helper in Task 4.

---

### Task 1: Employee task API (read, list, self-add)

**Files:**
- Create: `backend/api/routes/my.routes.ts`, `backend/api/controllers/my.controller.ts`, `backend/tests/my.routes.test.ts`
- Modify: `backend/api/routes/index.ts` (mount `/my`), `backend/api/services/task.service.ts` (`get` gains optional assignee scope; new `listMine`), `backend/api/repositories/task.repository.ts` (`listActiveByAssignee`), `backend/api/dtos/task.dto.ts` (`createOwnTaskDto`), `backend/api/services/board.service.ts` or controller (boards list for employees: id + name only)

**Interfaces:**
- Consumes: `taskService.create(member, dto)` (already validates board is active and assignee is an active employee — pass `{...dto, assigneeId: member.userId}`), `toSummary`, `boardRepository.findActiveInWorkspace`, `loadMember`, `requireRole`.
- Produces:
  - `GET /api/my/boards` → `{boards: [{id, name}]}` (active boards in the workspace, no counts)
  - `GET /api/my/tasks` → `{tasks: TaskSummary[]}` — my unarchived tasks, all statuses, sorted by `dueDate` ascending (nulls last)
  - `POST /api/my/tasks` → 201 `{task: TaskSummary}` (`selfAdded: true`)
  - `GET /api/my/tasks/:id` → `{task: TaskDetail, history, submissions: []}` (submissions filled in Task 3; return `[]` here)
  - `taskService.get(workspaceId: string, id: string, assigneeId?: string)` — when `assigneeId` is given, a task assigned to someone else or archived → 404.
  - `taskService.listMine(member: {userId; workspaceId}) → TaskSummary[]`
  - `createOwnTaskDto` = `createTaskDto.omit({assigneeId}).strict()`

- [ ] **Step 1: Write failing route tests** in `backend/tests/my.routes.test.ts`, mocking repositories the same way `task.routes.test.ts` does:
  - `manager gets 403 on GET /api/my/tasks` and `employee gets 403 on GET /api/tasks/:id` (manager router unchanged)
  - `GET /api/my/tasks returns only my unarchived tasks` — assert the repository was called with `(workspaceId, userId)`
  - `GET /api/my/tasks/:id → 404 for a task assigned to someone else`, `→ 404 for an archived task`, `→ 404 for a malformed id`
  - `POST /api/my/tasks sets assigneeId and createdBy to me` — 201, `task.selfAdded === true`, `task.assignee.id === userId`
  - `POST /api/my/tasks with assigneeId in body → 400 VALIDATION_ERROR` (even when it equals my own id)
  - `POST /api/my/tasks on an archived/foreign board → 404`
  - `GET /api/my/boards returns [{id, name}] only` (no `taskCount`, no `description`)
- [ ] **Step 2: Run** `cd backend && npx jest -i tests/my.routes.test.ts` — expect FAIL (route not mounted).
- [ ] **Step 3: Implement** the router, controller, service and repository changes listed above. `my.controller.ts` follows `task.controller.ts`'s try/next shape.
- [ ] **Step 4: Run** `npx jest -i` — all suites pass (existing 139 + new); `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `feat(my-tasks): employee task list, detail and self-added tasks API`

### Task 2: Status changes, checklist ticks, checklist merge

**Files:**
- Modify: `backend/api/routes/my.routes.ts`, `backend/api/controllers/my.controller.ts`, `backend/api/services/task.service.ts`, `backend/api/dtos/task.dto.ts`, `backend/api/constants/errorCodes.ts` (add `INVALID_TRANSITION`)
- Test: `backend/tests/my.routes.test.ts`, `backend/tests/task.service.test.ts`

**Interfaces:**
- Consumes: Task 1's assignee-scoped lookup.
- Produces:
  - `POST /api/my/tasks/:id/status` body `setStatusDto = {status: 'not_started'|'in_progress'|'blocked', blockedReason?: string}` (refine: reason required iff `blocked`) → `{task: TaskDetail}`
  - `POST /api/my/tasks/:id/checklist/:index` body `{done: boolean}` → `{task: TaskDetail}`; `:index` not an integer in range → 404
  - `taskService.setStatus(member, id, dto)`, `taskService.tickChecklist(member, id, index, done)`
  - Manager `PATCH /api/tasks/:id` checklist: `done` becomes optional in `updateTaskDto`; the server takes `done` from the existing item with the same (trimmed) text, `false` for new items. Clients can no longer set `done` through this route.

- [ ] **Step 1: Write failing tests**
  - `not_started → in_progress writes status_changed {from, to} and bumps lastActivityAt`
  - `blocked without blockedReason → 400`; `blocked with reason stores it; in_progress afterwards clears it`
  - `same status → 200, no event written`
  - `status change on a submitted task → 409 INVALID_TRANSITION`; same for `verified`
  - `status: 'submitted' or 'verified' in body → 400`
  - `tick item 1 → done true, checklist_updated {text, done:true}`; `tick index 5 of 2 → 404`; `tick on submitted task → 409`
  - `another employee's task → 404` for both routes
  - (service) `manager checklist edit keeps done for unchanged texts`: existing `[{a,done:true},{b,false}]`, dto `[{text:'a'},{text:'c'}]` → saved `[{a,true},{c,false}]`
- [ ] **Step 2: Run** the two test files — expect FAIL.
- [ ] **Step 3: Implement** the routes, DTOs, service methods and the merge in `taskService.update`.
- [ ] **Step 4: Run** `npx jest -i` and `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(my-tasks): status updates and checklist ticks for employees`

### Task 3: Submissions with private Cloudinary files

**Files:**
- Create: `backend/api/models/Submission.model.ts`, `backend/api/repositories/submission.repository.ts`, `backend/api/services/fileStorage.ts`, `backend/api/services/submission.service.ts`, `backend/api/dtos/submission.dto.ts`, `backend/api/routes/submission.routes.ts`, `backend/tests/submission.routes.test.ts`
- Modify: `backend/package.json` (`npm i cloudinary`), `backend/api/config/env.ts`, `backend/.env.example`, `backend/api/constants/errorCodes.ts`, `backend/api/routes/my.routes.ts`, `backend/api/routes/index.ts` (mount `/submissions`), `backend/api/services/task.service.ts` (detail returns submissions)

**Interfaces:**
- Produces:
  - Submission model: `workspaceId, taskId, employeeId, summary, attachments: [{publicId, resourceType: 'image'|'raw', format, name, size}], createdAt`. (Spec lists `url`/`mimeType`; we store no URL because files are private, and `format` from Cloudinary replaces the client-claimed MIME type.) Index `{taskId: 1, createdAt: -1}`.
  - `fileStorage` (the only module that imports `cloudinary`; tests mock it):
    - `isConfigured(): boolean`
    - `signUpload(folder: string): {cloudName, apiKey, timestamp, signature, folder, type: 'authenticated'}`
    - `inspect(publicId, resourceType): Promise<{bytes: number; format: string} | null>` — Admin API `resource(..., {type: 'authenticated', resource_type})`; for `raw` the format is the publicId's extension; `null` when not found
    - `remove(publicId, resourceType): Promise<void>` (best effort, never throws)
    - `signedUrl({publicId, resourceType, format}): string` — `utils.private_download_url` with `type: 'authenticated'`, `expires_at = now + 300`
  - `POST /api/my/tasks/:id/uploads` → `{cloudName, apiKey, timestamp, signature, folder, type}` for my `in_progress` task only (else 409/404); 503 when not configured. Uses `uploadLimiter`.
  - `POST /api/my/tasks/:id/submissions` body `{summary, attachments: [{publicId, resourceType, name}]}` (max 5, name 1–200) → 201 `{task: TaskDetail}`. Order: load my task (404) → must be `in_progress` (409) → attachment-required check (400) → for each attachment: `publicId` starts with `schedflow/<workspaceId>/<taskId>/`, `inspect` finds it, `bytes ≤ 10 MB`, format allowed — otherwise 400 `INVALID_ATTACHMENT` naming the file → create Submission → task `status='submitted'`, `submittedAt`, `lastActivityAt` → event `submitted`.
  - `GET /api/my/tasks/:id` and manager `GET /api/tasks/:id` both include `submissions: [{id, summary, createdAt, attachments: [{name, size, format}]}]`, newest first.
  - `GET /api/submissions/:id/attachments/:index/url` → `{url}`; router `workspaceLimiter, requireAuth, loadMember` (both roles). Allowed: the workspace manager, or the employee the task is currently assigned to. Anything else, bad id/index, other workspace → 404.

- [ ] **Step 1: Write failing tests** in `backend/tests/submission.routes.test.ts` with `jest.mock('../api/services/fileStorage')`:
  - `sign upload for my in_progress task returns folder schedflow/<ws>/<task>`; `→ 409 when not_started`; `→ 503 when not configured`; `→ 404 for a teammate's task`
  - `summary-only submission moves task to submitted, writes submitted event`
  - `attachmentRequired with no attachments → 400 ATTACHMENT_REQUIRED`, task unchanged
  - `attachment from another task's folder → 400 INVALID_ATTACHMENT`, nothing saved
  - `attachment inspect returns null → 400`; `bytes 10485761 → 400`; `format exe → 400`; `6 attachments → 400`
  - `second submission while submitted → 409` (double click)
  - `empty/whitespace summary → 400`; `2001 chars → 400`
  - `GET link as the assignee → {url}`; `as the manager → {url}`; `as another employee → 404`; `index out of range → 404`; `→ 503 when not configured`
  - `task detail lists submissions newest first without publicId`
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.** `npm i cloudinary` in `backend/`. Configure the SDK lazily inside `fileStorage` from `env` so the app boots without keys. Add a `// shortcut: files uploaded but never submitted stay in Cloudinary, add a cleanup job if storage grows` comment on the sign route.
- [ ] **Step 4: Run** `npx jest -i`, `npx tsc --noEmit`, `npm run build` — green.
- [ ] **Step 5: Commit** `feat(submissions): submit work with private Cloudinary attachments`

### Task 4: My tasks page and "Add task for myself"

**Files:**
- Create: `frontend/lib/api/myTaskApi.ts`, `frontend/lib/tasks/flags.ts`, `frontend/components/tasks/TaskHistory.tsx`, `frontend/app/(employee)/my-tasks/new/page.tsx`
- Modify: `frontend/app/(employee)/my-tasks/page.tsx`, `frontend/components/tasks/TaskForm.tsx` (prop `selfAssign?: boolean` hides the assignee field), `frontend/app/(manager)/tasks/[id]/page.tsx` (use `TaskHistory`, show submissions read-only: summary, time, file names), `frontend/lib/api/taskApi.ts` (detail type gains `submissions`)

**Interfaces:**
- Consumes: Task 1–3 endpoints; `TaskSummary`/`TaskDetail`/`HistoryItem` from `taskApi.ts`; `formatDue` from `TaskCard`; `localToday` (move it from `TaskForm.tsx` into `lib/tasks/flags.ts` and import it back).
- Produces:
  - `myTaskApi = {boards(), list(), get(id), create(data), setStatus(id, status, blockedReason?), tick(id, index, done), signUpload(id), submit(id, {summary, attachments}), attachmentUrl(submissionId, index)}` — query keys `['my-tasks']`, `['my-task', id]`, `['my-boards']`
  - `isOverdue(task: {dueDate: string|null; status}, today = localToday()): boolean`
  - `sortNextSteps(tasks): TaskSummary[]` — excludes `verified`; overdue first, then `dueDate` ascending, nulls last
  - `<TaskHistory history={...} />` — moves `describe`/`formatAt` out of the manager page and adds: `status_changed` → "{who} moved this to {Status}" (+ " — {reason}" when present), `checklist_updated` → "{who} ticked / unticked “{text}”", `submitted` → "{who} submitted work"
  - `STATUS_LABEL` exported from `TaskHistory.tsx` (same labels as the manager page uses today)

- [ ] **Step 1:** Add a tiny assert self-check for the date logic, run with plain Node (v26 strips types; use a relative `.ts` import, no `@/` alias, in both files): `frontend/lib/tasks/flags.check.ts` asserting due yesterday + `in_progress` → overdue; due today → not; due yesterday + `submitted` → not; `sortNextSteps` order on 4 sample tasks. Run `node lib/tasks/flags.check.ts` — expect failure before implementing, success after.
- [ ] **Step 2:** Build My tasks: heading, note, three chips with counts, "Your next steps" list rows (title, board-less is fine, due date with Overdue badge, Self-added label, next-action button linking to `/my-tasks/<id>`; "Submit work" links to `/my-tasks/<id>?submit=1`), empty state, and an "Add task for myself" button to `/my-tasks/new`.
- [ ] **Step 3:** Build `/my-tasks/new` with `TaskForm` (`mode='create'`, `selfAssign`, boards from `myTaskApi.boards()`); on success go to `/my-tasks`.
- [ ] **Step 4:** Swap the manager task page to `TaskHistory` and add its read-only submissions list.
- [ ] **Step 5: Run** `cd frontend && npm run lint && npm run build` — 0 problems, build OK.
- [ ] **Step 6: Commit** `feat(my-tasks): my tasks page and add task for myself`

### Task 5: Employee task page and Submit work

**Files:**
- Create: `frontend/app/(employee)/my-tasks/[id]/page.tsx`, `frontend/components/tasks/SubmitWorkSheet.tsx`, `frontend/lib/api/uploadFile.ts`

**Interfaces:**
- Consumes: `myTaskApi`, `TaskHistory`, `STATUS_LABEL`, `formatDue`, `isOverdue`.
- Produces:
  - `uploadFile(file: File, signed): Promise<{publicId: string; resourceType: 'image'|'raw'; name: string}>` — `fetch` POST multipart to `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload` with `file, api_key, timestamp, signature, folder, type`. Not through `httpClient` (different host, no cookies).
  - `ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx'`, `MAX_BYTES = 10 * 1024 * 1024`, `MAX_FILES = 5` (in `SubmitWorkSheet.tsx`)

- [ ] **Step 1:** Task page: title, board, due (Overdue badge), priority, status, description, "An attachment is required when submitting." note when set; status buttons by state — `not_started`: "Start"; `in_progress`: "Mark blocked", "Submit work"; `blocked`: shows reason + "Resume"; "Mark blocked" opens an inline reason field (required). Checklist items are checkboxes calling `tick` (disabled when submitted/verified). Submissions list with file links that call `attachmentUrl` then `window.open` the returned URL. History via `TaskHistory`.
- [ ] **Step 2:** `SubmitWorkSheet`: overlay panel (full-screen below `sm`) with task title, "N/M checklist items" and due date, "Work summary" textarea (required, 2000 max), file input (`multiple`, `ACCEPT`), selected files list with remove buttons; client rejects >5 files, >10 MB, other extensions with a message naming the file. On "Submit for review": sign → upload each file → submit; buttons disabled while pending; on error show `getFriendlyErrorMessage`. "Keep working" closes. Opens automatically when the URL has `?submit=1` and status is `in_progress`. Esc closes; focus starts on the summary field.
- [ ] **Step 3:** Invalidate `['my-tasks']` and `['my-task', id]` after every mutation.
- [ ] **Step 4: Run** `npm run lint && npm run build` — clean.
- [ ] **Step 5: Commit** `feat(my-tasks): task page with status, checklist and submit work`
