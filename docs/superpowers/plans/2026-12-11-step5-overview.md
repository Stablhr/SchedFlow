# Step 5: Overview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The manager's Overview page ("Your team, in the flow.") shows the four counters, Needs your attention, Ready to review and Team pulse, from one server call plus the existing reviews list.

**Architecture:** A manager-only `GET /api/overview?from=&to=` returns raw facts (open task summaries, verified count for the given range, active members with their active-task count and last task activity). The frontend computes Overdue/Stalled with the existing `flags.ts` (flags stay computed on read, in the manager's local time) and reuses `GET /api/reviews` for Ready to review.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest + Supertest; Next.js 16, TanStack Query 5.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` — 6.3 (flags), 6.5 Overview, 7 step 5, 8 (week boundaries Monday–Sunday in the manager's local time).

## Global Constraints

- `GET /api/overview` (manager only: `workspaceLimiter, requireAuth, loadMember, requireRole('manager')`) query `from`, `to` = ISO datetimes, both required, `from < to`, range ≤ 31 days → else 400. Response:
  `{openTasks: TaskSummary[], verifiedCount: number, members: [{userId, name, activeTaskCount, lastActivityAt: string | null}]}`.
  - `openTasks`: my workspace, `archivedAt: null`, `status != 'verified'`, same `TaskSummary` shape as board lists (reuse `toSummary`, includes `assignee`, `dueDate` (date-only string), `status`, `lastActivityAt`, `selfAdded`, `progress`). Cap 500, newest `lastActivityAt` first (`shortcut:` comment).
  - `verifiedCount`: tasks in my workspace (archived included — verified work still counts) with `verifiedAt >= from && verifiedAt < to`.
  - `members`: active employees of my workspace (`listActiveEmployees`), sorted by name; `activeTaskCount` = their non-archived, non-verified tasks; `lastActivityAt` = max `lastActivityAt` over ALL their non-archived tasks, or null.
- Frontend computes "last week" as the previous Monday 00:00 → this Monday 00:00 in the browser's local time and passes them as `from`/`to`.
- Counters (exact labels): "Active tasks" (= openTasks.length, sub-line "{n} members" where n = members with activeTaskCount > 0; "1 member" singular), "Verified last week" (= verifiedCount), "Overdue tasks" (= openTasks where `isOverdue`), "Awaiting review" (= openTasks with status `submitted`).
- "Needs your attention": open tasks that are Overdue or Stalled (`stalledDays` non-null); order overdue first, then oldest `lastActivityAt` first; each row: title (link to `/tasks/{id}`), assignee, due date, "Updated {relative time}", flags via `TaskFlags`; show at most 8 with "View all on Boards" link to `/boards`; empty state "Nothing needs your attention."
- "Ready to review": from `GET /api/reviews` — the newest one: title, employee, submitted time, summary excerpt (140 chars, word boundary — reuse the helper from `/reviews` if exported, else export it), first attachment name (+ "and {n} more"), button "Review submission" → `/reviews/{taskId}`; plus "{n} others waiting" link to `/reviews` when more exist; empty state "Nothing to review right now."
- "Team pulse": one card per member: name, "{n} active tasks" ("1 active task"), "Last update {relative time}" or "No task activity yet"; link "View team" → `/team`. Empty state "No team members yet." with a link to `/team`.
- Heading "Your team, in the flow." (keep). Relative times: "just now" (<1 min), "{n} min ago", "{n} h ago", "{n} d ago" (one small helper in `frontend/lib/tasks/` with a node self-check).
- Theme tokens only; responsive grid (counters 2×2 on phones, 4 across on desktop). Commits: conventional, no `Co-Authored-By`/Claude attribution. Backend full run: `npx jest -i --runTestsByPath tests/*.test.ts`.

## Review Focus

1. **Week boundary** — a task verified Sunday 23:30 local counts in last week; Monday 00:10 does not. Frontend computes boundaries locally; self-check `lastWeekRange(now)` for a Monday, a Sunday and a mid-week date.
2. **Archived tasks** never appear in openTasks/counters/attention; verified archived tasks still count in `verifiedCount`. Test in Task 1.
3. **Other workspaces' data** never leaks into any of the three parts. Test in Task 1.
4. **A deactivated or departed employee's open tasks** still appear in openTasks (they need reassigning) but the person is not in Team pulse. Test in Task 1.
5. **Empty workspace** (no members, no tasks) renders all four sections with empty states, no crash. Browser check.

---

### Task 1: Backend — overview endpoint

**Files:**
- Create: `backend/api/services/overview.service.ts`, `backend/api/controllers/overview.controller.ts`, `backend/api/routes/overview.routes.ts`, `backend/api/dtos/overview.dto.ts`, `backend/tests/overview.routes.test.ts`
- Modify: `backend/api/routes/index.ts`, `backend/api/repositories/task.repository.ts` (open tasks, verified count, per-assignee aggregates); export `toSummary` (and names helper) from `task.service.ts` if not exported

**Interfaces (produces):** `GET /api/overview?from&to` as in Global Constraints.

- [ ] **Step 1: Write failing tests** (mock repositories like `review.routes.test.ts`): manager gets the three parts; employee → 403; missing/invalid/reversed/too-long range → 400; verifiedCount passes the range and workspace to the repository; archived tasks excluded from openTasks query (assert the filter); members built from active employees with counts and max activity (null when none); a task whose assignee isn't an active member still appears in openTasks.
- [ ] **Step 2: Run** the new test file — FAIL.
- [ ] **Step 3: Implement** (use `countDocuments` and one `aggregate` grouped by `assigneeId` for count/max — or two simple queries — keep it readable).
- [ ] **Step 4: Run** full backend suite + `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(overview): overview endpoint with counters, open tasks and team pulse`

### Task 2: Frontend — Overview page

**Files:**
- Create: `frontend/lib/api/overviewApi.ts`, `frontend/lib/tasks/time.ts` (`lastWeekRange(now: Date): {from: Date; to: Date}`, `relativeTime(iso: string, now = Date.now()): string`), `frontend/lib/tasks/time.check.ts`
- Modify: `frontend/app/(manager)/overview/page.tsx`; export the summary excerpt helper from wherever `/reviews` defines it if needed

**Interfaces:** consumes Task 1 and `GET /api/reviews` (`reviewApi`). Query keys `['overview', from]`, `['reviews']`. Refetch on window focus (TanStack default) is enough; no polling.

- [ ] **Step 1:** Self-check `time.check.ts`: `lastWeekRange` for Wed 2026-12-09 12:00 local → Mon 2026-11-30 00:00 to Mon 2026-12-07 00:00; for Mon 2026-12-07 00:05 → 2026-11-30 → 2026-12-07; for Sun 2026-12-13 23:59 → 2026-11-30 → 2026-12-07; `relativeTime` cases at 30 s, 5 min, 3 h, 2 d.
- [ ] **Step 2:** Implement the page per Global Constraints; loading and error states (role="alert" with friendly message and "Try again").
- [ ] **Step 3: Run** `cd frontend && node lib/tasks/time.check.ts && node lib/tasks/flags.check.ts && npm run lint && npm run build` — clean.
- [ ] **Step 4: Commit** `feat(overview): counters, needs your attention, ready to review and team pulse`
