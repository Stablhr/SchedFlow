# Step 4: Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The manager reviews submitted work (Ready-to-review list, Review submission page, Verify or Send back with a note), the employee sees why work was sent back and resubmits, and Overdue/Stalled flags show everywhere tasks are listed.

**Architecture:** `Submission` gains an optional `review` subdocument; a manager-only `POST /api/tasks/:id/review` moves a `submitted` task to `verified` or back to `in_progress` atomically and records the decision on the latest submission. A manager-only `GET /api/reviews` lists open submissions. Flags stay computed on read in `frontend/lib/tasks/flags.ts`.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest + Supertest; Next.js 16, TanStack Query 5, shadcn.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` — sections 6.2 (Submission.review, ActivityEvent), 6.3 (flags, only the manager verifies), 6.4 (signed links), 6.5 (Review submission), 7 step 4.

## Global Constraints

- Only the manager reviews. Review applies only to a task whose status is `submitted` → otherwise 409 `INVALID_TRANSITION`. Foreign-workspace, archived or malformed ids → 404 `NOT_FOUND`. Employees → 403.
- `POST /api/tasks/:id/review` body `{decision: 'verified' | 'sent_back', note?: string}`; `note` trimmed, max 1000; required (min 1) when `decision === 'sent_back'` → else 400 validation. Strict DTO.
- The status change is ONE atomic `findOneAndUpdate` filtered on `{_id, workspaceId, archivedAt: null, status: 'submitted'}`: verified → `$set {status:'verified', verifiedAt: now, verifiedBy: me, lastActivityAt: now}`; sent_back → `$set {status:'in_progress', lastActivityAt: now}`, `$unset {verifiedAt, verifiedBy}`. Null → 409 INVALID_TRANSITION (two managers' clicks can't both win). Then set `review = {decision, note?, reviewedBy, reviewedAt}` on the task's latest submission and record activity `verified` / `sent_back` (meta `{note}` for sent_back).
- Task detail (both manager and employee views) adds `blockedReason: string | null` and each submission adds `review: {decision, note: string | null, reviewedAt, reviewerName} | null`.
- `GET /api/reviews` → `{reviews: [{taskId, title, boardName, assigneeName, dueDate, submissionId, submittedAt, summary, attachmentNames: string[], attachmentCount}]}` for non-archived `submitted` tasks in my workspace, newest submission first. The latest submission per task only.
- **Stalled**: status `in_progress` or `not_started` and `lastActivityAt` older than 3 days (72 h) → label `Stalled · N days` (N = whole days since last activity). **Overdue**: unchanged (`isOverdue`). Flags computed on read in `frontend/lib/tasks/flags.ts`.
- Copy (exact): page heading for the list "Ready to review"; empty state "Nothing to review right now."; buttons "Review submission", "Verify", "Send back"; send-back field label "What needs to change?"; employee banner "Sent back: {note}"; history lines "verified this task", "sent this back: {note}"; card flags "Overdue", "Stalled · N days", "Awaiting review", "Verified".
- Signed attachment links use the existing `GET /api/submissions/:id/attachments/:index/url` (manager allowed); never render a stored URL.
- Theme tokens only; no `bg-black`/raw hex. Commits: conventional, no `Co-Authored-By`/Claude attribution. Backend full run: `npx jest -i --runTestsByPath tests/*.test.ts` (plain `npx jest -i` misses suites on this OneDrive path).

## Review Focus

1. **Two reviews race** (two tabs, or verify racing the employee's nothing) → second gets 409, one activity event, one review written. Test in Task 1.
2. **Send back then resubmit** → task goes `in_progress`, employee can submit again (existing claimSubmit), the new submission has `review: null`, the old keeps its sent_back review; Ready-to-review shows the new one. Test in Task 1 (service level) and browser.
3. **Employee tries to verify** their own task via `/api/tasks/:id/review` or `/api/my/tasks/:id/status {status:'verified'}` → 403 / 400. Test in Task 1.
4. **Stalled boundary**: exactly 72 h → not stalled; `submitted`/`blocked`/`verified` never stalled; N rounds down. Self-check in Task 3.
5. **Attachment links from the review page** for a file on a sent-back older submission still work for the manager. Covered by existing route; browser check.

---

### Task 1: Backend — review endpoint, review list, detail fields

**Files:**
- Modify: `backend/api/models/Submission.model.ts` (`review`), `backend/api/repositories/task.repository.ts` (`claimReview`), `backend/api/repositories/submission.repository.ts` (latest per task, set review, list latest for tasks), `backend/api/services/task.service.ts` (detail: `blockedReason`, submission `review`), `backend/api/dtos/task.dto.ts` (`reviewDto`), `backend/api/routes/task.routes.ts`, `backend/api/controllers/task.controller.ts`, `backend/api/routes/index.ts`
- Create: `backend/api/services/review.service.ts`, `backend/api/routes/review.routes.ts` (or a `GET /api/reviews` route via the task controller — keep the existing layering), `backend/tests/review.routes.test.ts`

**Interfaces (produces):** `POST /api/tasks/:id/review` → 200 `{task: TaskDetail}`; `GET /api/reviews` → as in Global Constraints. `TaskDetail.blockedReason`, `TaskDetail.submissions[].review`.

- [ ] **Step 1: Write failing tests** (`review.routes.test.ts`, mocking repositories like `task.routes.test.ts`):
  - verify a submitted task → 200, `claimReview` called with the atomic filter/update, latest submission gets `review.decision 'verified'`, activity `verified`
  - send back with note → status `in_progress`, review `{decision:'sent_back', note}`, activity `sent_back` with `{note}`
  - send back without note / blank note → 400; unknown field → 400; decision `'done'` → 400
  - task not submitted (claimReview returns null) → 409 INVALID_TRANSITION, no review written, no activity
  - employee → 403; malformed id / other workspace → 404
  - `GET /api/reviews` returns only submitted, non-archived tasks of my workspace, newest first, with the latest submission's summary and attachment names; employee → 403
  - detail includes `blockedReason` and submission `review` (null for unreviewed)
  - employee `POST /api/my/tasks/:id/status {status:'verified'}` still → 400 (regression)
- [ ] **Step 2: Run** `cd backend && npx jest -i --runTestsByPath tests/review.routes.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** full backend suite and `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(review): verify or send back submitted work`

### Task 2: Frontend — Ready to review, Review submission, send-back for the employee

**Files:**
- Create: `frontend/lib/api/reviewApi.ts`, `frontend/app/(manager)/reviews/page.tsx`, `frontend/app/(manager)/reviews/[taskId]/page.tsx`
- Modify: `frontend/lib/api/taskApi.ts` (types: `blockedReason`, submission `review`), `frontend/components/tasks/TaskHistory.tsx` (verified / sent_back lines), `frontend/app/(manager)/tasks/[id]/page.tsx` ("Review submission" button when submitted; show each submission's review), `frontend/app/(employee)/my-tasks/[id]/page.tsx` (banner "Sent back: {note}" when in progress and the latest submission was sent back; use `blockedReason` from the detail instead of deriving it from history; show each submission's review), `frontend/lib/api/getFriendlyErrorMessage.ts` if a new code appears

**Interfaces:** consumes Task 1. Query keys `['reviews']`, existing task keys. After a review: invalidate `['reviews']`, the task, and board task lists; navigate to `/reviews`.

- `/reviews`: heading "Ready to review", list rows (title, employee, board, submitted time, summary excerpt ~140 chars, attachment name(s), due date) each with "Review submission" → `/reviews/{taskId}`; empty state "Nothing to review right now."
- `/reviews/[taskId]`: task title, employee, board, due date, flags; latest submission summary and attachments (button per file fetching a signed link, opened in a new tab); checklist state (read-only); history; actions "Verify" and "Send back" (reveals textarea "What needs to change?", required, then "Send back" confirm). Buttons disabled while pending. 409 → friendly message and refetch (someone already reviewed it). If the task is no longer `submitted`, show its status and no actions.
- [ ] **Step 1:** Implement.
- [ ] **Step 2: Run** `cd frontend && npm run lint && npm run build` — clean.
- [ ] **Step 3: Commit** `feat(review): ready to review list and review submission page`

### Task 3: Frontend — Overdue and Stalled flags everywhere

**Files:**
- Modify: `frontend/lib/tasks/flags.ts` (add `stalledDays(task: {status, lastActivityAt}, now = Date.now()): number | null`), `frontend/lib/tasks/flags.check.ts`, `frontend/components/boards/TaskCard.tsx`, `frontend/app/(manager)/tasks/[id]/page.tsx`, `frontend/app/(employee)/my-tasks/page.tsx`, `frontend/app/(employee)/my-tasks/[id]/page.tsx`, `frontend/app/(manager)/reviews/page.tsx` (Overdue only)

- `stalledDays` returns `Math.floor(ms / 86_400_000)` when status is `in_progress`/`not_started` and `now - lastActivityAt > 72h`, else `null`.
- Cards show, as small pills: priority (existing), "Overdue", "Stalled · N days", "Awaiting review" (submitted), "Verified" (verified), "Self-added" (existing). Same pills on the task pages and My tasks rows.
- [ ] **Step 1:** Add self-check cases: 71 h → null; 72 h exactly → null; 73 h → 3; 9.5 days → 9; `submitted`/`blocked`/`verified` → null.
- [ ] **Step 2:** Implement; `node lib/tasks/flags.check.ts` passes.
- [ ] **Step 3: Run** `npm run lint && npm run build` — clean.
- [ ] **Step 4: Commit** `feat(flags): overdue and stalled flags on cards and task pages`
