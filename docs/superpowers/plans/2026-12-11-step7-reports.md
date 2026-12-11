# Step 7: Reports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The manager's Reports page ("A simple view of work completed.") shows, for a chosen Monday–Sunday week (default last week), Verified tasks, Team members and Pending reviews counters, a "Verified completions by employee" bar chart including members with 0, and Export CSV.

**Architecture:** One manager-only `GET /api/reports?from&to` returns the verified tasks in the range, the members to chart, and the current pending-review count. The week range is computed in the browser (`lastWeekRange` from step 5, generalized), the chart is plain HTML/CSS (no chart dependency), and the CSV is built in the browser from the same response.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest + Supertest; Next.js 16, TanStack Query 5.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` — 2 non-goal ("Reports that rank or score people; Reports only count verified tasks"), 6.1 (deactivated people's verified tasks still count in past Reports), 6.5 Reports, 7 step 7, 8 (week boundaries Monday–Sunday, manager's local time).

## Global Constraints

- `GET /api/reports?from=<ISO>&to=<ISO>` — guards `workspaceLimiter, requireAuth, loadMember, requireRole('manager')`; same query DTO rules as `/api/overview` (reuse `overviewQueryDto` or a shared one: both required, strict, from < to, range ≤ 31 days → else 400). Response:
  `{verified: [{taskId, title, boardName, assigneeId, assigneeName, verifiedAt, dueDate: string | null}], members: [{id, name, status: 'active' | 'deactivated', count}], pendingReviews: number}`.
  - `verified`: tasks of my workspace with `verifiedAt >= from && < to`, archived included (verified work stays verified), sorted by `verifiedAt` asc; board names via `boardRepository.findInWorkspace` (archived boards still named).
  - `members`: every employee currently in my workspace (active and deactivated) PLUS any other assignee of a task in `verified` (e.g. someone who left) — each with `count` = their tasks in `verified`; sorted by name (A→Z). Never sorted by count (no ranking).
  - `pendingReviews`: tasks of my workspace with `status: 'submitted'`, `archivedAt: null` (current, not range-bound).
- Week picker: label "Week of {Mon D} – {Mon D, YYYY}" (e.g. "Week of Nov 30 – Dec 6, 2026"; the end shown is Sunday), buttons "Previous week" / "Next week" (icon buttons with those aria-labels); Next is disabled on the current week; default is last week. `weekRange(date)` → `{from: Monday 00:00 local, to: next Monday 00:00 local}` added to `frontend/lib/tasks/time.ts` (and `lastWeekRange(now)` = `weekRange(now - 7 days)`), with self-check cases.
- Counters (exact labels): "Verified tasks" (= verified.length), "Team members" (= members.length), "Pending reviews" with sub-line "Not counted" (= pendingReviews).
- Chart: heading "Verified completions by employee"; one horizontal bar per member in the `members` order, label = name (plus a "Deactivated" text tag when deactivated), bar length ∝ count (scale max = max count, min 1), count printed after the bar in text color, a member with 0 shows "0" and no bar; single series → one fill color = the theme primary token, no legend; bars ≤ 20px thick, 4px rounded end, 2px gap; each bar has a hover/focus tooltip "{name}: {n} verified" (`title` attribute is enough); the chart is `aria-hidden` and followed by a visually hidden `<table>` with the same data (caption "Verified completions by employee").
- Empty week: counters show 0 and the chart area shows "No verified tasks this week." above the zero rows (members still listed).
- Export CSV: button "Export CSV" (disabled while loading); file name `schedflow-verified-{YYYY-MM-DD of Monday}.csv`; header `Employee,Task,Board,Verified at,Due date`; one row per verified task; `Verified at` as local `YYYY-MM-DD HH:mm`; values quoted when they contain `,` `"` or newlines (`"` doubled); fields starting with `=`, `+`, `-`, `@` are prefixed with `'` (spreadsheet formula injection); UTF-8 with BOM. CSV builder in `frontend/lib/reports/csv.ts` (import-free) with `csv.check.ts`.
- Heading "A simple view of work completed."; "Assign task" stays top right (layout). Theme tokens only. Commits: conventional, no `Co-Authored-By`/Claude attribution. Backend full run: `npx jest -i --runTestsByPath tests/*.test.ts`.

## Review Focus

1. **A deactivated or departed employee's verified tasks** still count in the week and they appear in the chart (with the tag). Test in Task 1.
2. **Archived verified tasks** still count; a task verified then sent back… cannot happen (verify is final), but a task verified Sunday 23:59 local belongs to that week and Monday 00:00 to the next — `weekRange` self-check.
3. **Workspace isolation**: other workspaces' tasks, members and pending reviews never appear. Test in Task 1.
4. **CSV safety**: commas, quotes, newlines and formula-leading characters in titles/names/board names are escaped — `csv.check.ts`.
5. **No ranking**: members are always alphabetical, ties and zeros included. Test in Task 1.

---

### Task 1: Backend — reports endpoint

**Files:**
- Create: `backend/api/services/report.service.ts`, `backend/api/controllers/report.controller.ts`, `backend/api/routes/report.routes.ts`, `backend/tests/reports.routes.test.ts`
- Modify: `backend/api/routes/index.ts`, `backend/api/repositories/task.repository.ts` (verified-in-range list, submitted count), `backend/api/repositories/user.repository.ts` (all employees of a workspace) if needed

- [ ] **Step 1: Write failing tests** (mocked repositories, style of `overview.routes.test.ts`): manager gets the shape; employee → 403; range validation 400s; verified sorted asc with board names (archived board named); members = workspace employees (active + deactivated) + a departed assignee, counts right, zeros included, alphabetical; pendingReviews passes workspace + submitted + not archived; repository filters assert workspaceId on every query.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** full suite + `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(reports): weekly verified tasks report endpoint`

### Task 2: Frontend — Reports page

**Files:**
- Create: `frontend/app/(manager)/reports/page.tsx`, `frontend/lib/api/reportApi.ts`, `frontend/components/reports/VerifiedChart.tsx`, `frontend/lib/reports/csv.ts`, `frontend/lib/reports/csv.check.ts`
- Modify: `frontend/lib/tasks/time.ts` (+ `time.check.ts`) for `weekRange`; keep `lastWeekRange` behaviour

**Interfaces:** consumes Task 1. Query key `['reports', fromISO]`; send `from`/`to` with `toISOString()`.

- [ ] **Step 1:** `weekRange` + checks (Wed 2026-12-09 → Mon 2026-12-07 .. Mon 2026-12-14; Sun 2026-12-13 23:59 → same; Mon 2026-12-14 00:00 → Mon 2026-12-14 .. Mon 2026-12-21); CSV builder + checks (escaping, formula prefix, BOM, header).
- [ ] **Step 2:** Page per Global Constraints: picker, counters, chart + hidden table, export, loading / error (role="alert" + "Try again") / empty states.
- [ ] **Step 3: Run** `cd frontend && node lib/tasks/time.check.ts && node lib/reports/csv.check.ts && node lib/tasks/flags.check.ts && npm run lint && npm run build` — clean.
- [ ] **Step 4: Commit** `feat(reports): week picker, counters, completions chart and CSV export`
