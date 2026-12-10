# Step 3b: Joining a Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sign-up asks leader or employee; employees join a workspace by the leader's join code (leader approves) or by an email invite (instant, also for people who already have an account); leaders can reset the code; employees can leave.

**Architecture:** The workspace gets a `joinCode`; the user gets one `joinRequest` subdocument (`{workspaceId, requestedAt, declinedAt}`) instead of a new collection. A new `join` service/router serves the employee side (works without a workspace) and a `workspace` router serves the leader side. Invites gain an authenticated `join` route for signed-in accounts. Frontend: role choice on sign-up, a `/join` page for employees without a workspace, join code + requests on the Team page, and a sign-in path on the accept-invite page.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest + Supertest; Next.js 16, TanStack Query 5, shadcn.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` — section 6.6 (added 2026-12-10), plus 5 and 6.2.

## Global Constraints

- **Join code**: 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0, 1), generated with `crypto.randomInt`, stored uppercase without a dash, unique (sparse unique index on `Workspace.joinCode`). Displayed as `XXX-XXX`. Input is normalised: uppercase, strip everything that isn't A–Z/0–9. On a duplicate-key collision, regenerate (max 5 tries). Workspaces created before this step get a code lazily the first time the leader asks for it.
- **One workspace per employee.** A user with `workspaceId` set, or with `role: 'manager'`, cannot send a join request or accept an invite → 409 `LEAVE_WORKSPACE_FIRST`.
- **One join request per employee**: a new valid code replaces the previous request (pending or declined). Approve sets `workspaceId` and clears `joinRequest`; Decline sets `joinRequest.declinedAt`. Approve/decline/invite-join use one atomic `findOneAndUpdate` with the full precondition in the filter (no read-then-save), so two leaders' clicks or a click racing a cancel can't both win.
- Leader routes are scoped to `req.member.workspaceId`; a request for another workspace, a declined one, an already-member, a malformed id → 404 `NOT_FOUND`.
- Employee join routes need a signed-in **user** account (`req.auth.type === 'user'`) but no workspace; they must not go through `loadMember` (which 403s `NO_WORKSPACE`).
- Invites: creating an invite for an email whose user is already a member of **this** workspace → 409 `ALREADY_MEMBER`; any other existing account may be invited (the block happens on accept). Accepting via sign-in requires the signed-in user's email to equal the invite email (case-insensitive) → else 403 `INVITE_WRONG_ACCOUNT`. Joining via invite clears any `joinRequest`.
- Leaving: employees only (`POST /api/join/leave`); sets `workspaceId: null`; tasks are untouched. Managers → 403 `FORBIDDEN`.
- `registerDto` gains `role: 'manager' | 'employee'` (required). `workspaceName` (trimmed 1–80) is required when `role === 'manager'` and must be absent/ignored for employees. Employees are created with `workspaceId: null`.
- Rate limits: `POST /api/join` uses a new `joinLimiter` (20 per 15 min, same `makeLimiter` pattern); leader workspace routes use `workspaceLimiter`; invite `join` uses `invitePublicLimiter`.
- New error codes: `JOIN_CODE_INVALID` (404), `LEAVE_WORKSPACE_FIRST` (409), `ALREADY_MEMBER` (409), `INVITE_WRONG_ACCOUNT` (403). Map all four in `getFriendlyErrorMessage` with fixed friendly text (no raw server messages).
- Copy (exact): sign-up choice "I'm a leader" / "I'm an employee"; `/join` heading "Join a workspace", field label "Workspace code", pending text "Request sent to {workspace}. Waiting for your leader to approve.", declined text "Your request to join {workspace} was declined."; Team page headings "Join code" and "Join requests", buttons "Reset code", "Approve", "Decline"; "Leave workspace"; blocked text "Leave your current workspace first."
- Theme tokens only; no `bg-black`/raw hex. Commits: conventional, no `Co-Authored-By`/Claude attribution. Backend tests run with `npx jest -i`.

## Review Focus

1. **Employee without a workspace signs in** → lands on `/join` (not signed out with the old NO_WORKSPACE message), and every workspace page still refuses them (API 403 `NO_WORKSPACE`). Tests: Task 1 (API), Task 3 (RoleGuard redirect, checked in review/browser).
2. **Leaked old code after Reset** → 404 `JOIN_CODE_INVALID`; requests already sent stay approvable. Test in Task 1.
3. **Approve races Cancel / a new code** → approve's filter requires the request still pointing at this workspace and not declined; otherwise 404 and nothing changes. Test in Task 1.
4. **Invite opened by the wrong signed-in account** (e.g. the leader clicking their own test invite) → 403 `INVITE_WRONG_ACCOUNT`, invite stays pending. Test in Task 2.
5. **Leader or already-member uses a code or invite** → 409 `LEAVE_WORKSPACE_FIRST`, nothing changes. Tests in Task 1 and 2.

---

### Task 1: Backend — role at sign-up, join codes, join requests, leave

**Files:**
- Create: `backend/api/services/join.service.ts`, `backend/api/controllers/join.controller.ts`, `backend/api/routes/join.routes.ts`, `backend/api/routes/workspace.routes.ts`, `backend/api/dtos/join.dto.ts`, `backend/tests/join.routes.test.ts`
- Modify: `backend/api/models/Workspace.model.ts` (`joinCode`), `backend/api/models/User.model.ts` (`joinRequest`), `backend/api/repositories/workspace.repository.ts`, `backend/api/repositories/user.repository.ts`, `backend/api/dtos/auth.dto.ts`, `backend/api/services/auth.service.ts` (`register`), `backend/api/routes/index.ts`, `backend/api/middleware/rateLimit.ts` (`joinLimiter`), `backend/api/constants/errorCodes.ts`, `backend/tests/auth.register.test.ts`

**Interfaces (produces):**
- `POST /api/auth/register` body adds `role`; manager → workspace + code created as today; employee → user with `workspaceId: null`, no workspace.
- Employee (requireAuth, user account, no `loadMember`), mounted at `/api/join`:
  - `GET /` → `{request: {workspaceName, requestedAt, declined: boolean} | null, inWorkspace: boolean}`
  - `POST /` body `{code}` → 200 `{request}`; unknown code → 404 `JOIN_CODE_INVALID`; manager / already in a workspace → 409 `LEAVE_WORKSPACE_FIRST`
  - `DELETE /` → 204 (cancel; no-op if none)
  - `POST /leave` → 204 (employee in a workspace; manager → 403)
- Leader (`workspaceLimiter, requireAuth, loadMember, requireRole('manager')`), mounted at `/api/workspace`:
  - `GET /join-code` → `{code}` (6 chars, lazily created) ; `POST /join-code/reset` → `{code}` (new)
  - `GET /join-requests` → `{requests: [{userId, firstName, lastName, email, requestedAt}]}` (pending only, oldest first)
  - `POST /join-requests/:userId/approve` → 204 ; `POST /join-requests/:userId/decline` → 204
- `joinService.generateCode(): string`, `normaliseCode(input: string): string`

- [ ] **Step 1: Write failing tests** (`join.routes.test.ts`, mocking repositories like `task.routes.test.ts`; plus register tests):
  - register `role: 'employee'` without workspaceName → 201, user created with `workspaceId: null`, no workspace created; `role: 'manager'` without workspaceName → 400; missing role → 400
  - `normaliseCode(' k7p-4qx ')` → `'K7P4QX'`; `generateCode()` 200 times → all match `/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/`
  - POST /api/join valid code → request stored `{workspaceId, requestedAt}`; response has workspaceName, `declined: false`
  - unknown code → 404 JOIN_CODE_INVALID; manager → 409 LEAVE_WORKSPACE_FIRST; employee already in a workspace → 409
  - second code replaces the first request; DELETE clears it
  - GET /api/join for a declined request → `declined: true`
  - employee without workspace calling `/api/my/tasks` → 403 NO_WORKSPACE (unchanged)
  - leader GET join-code on a workspace without one → generates and saves; reset → new code differs, old code → 404 on POST /api/join
  - join-requests lists only pending requests for my workspace (not declined, not other workspaces)
  - approve → user gets `workspaceId`, `joinRequest` cleared; approve when the atomic update returns null (cancelled / other workspace / declined / malformed id) → 404
  - decline → `declinedAt` set; employee → 403 on all leader routes
  - leave: employee → 204 and `workspaceId: null`; manager → 403
- [ ] **Step 2: Run** `cd backend && npx jest -i tests/join.routes.test.ts tests/auth.register.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest -i` and `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(join): leader or employee sign-up, join codes and join requests`

### Task 2: Backend — invites for existing accounts

**Files:**
- Modify: `backend/api/services/invite.service.ts`, `backend/api/controllers/invite.controller.ts`, `backend/api/routes/invite.routes.ts`, `backend/api/repositories/user.repository.ts`, `backend/api/constants/errorCodes.ts`, `backend/tests/invite.routes.test.ts`, `backend/tests/invite.service.test.ts`

**Interfaces (produces):**
- `POST /api/invites` no longer rejects existing emails; existing user who is a member of this workspace → 409 `ALREADY_MEMBER`.
- `POST /api/invites/lookup` → `{email, firstName, workspaceName, hasAccount: boolean}`
- `POST /api/invites/accept` (new account, unchanged behaviour) still → 409 `EMAIL_EXISTS` when the email has an account.
- `POST /api/invites/join` (invitePublicLimiter, requireAuth, user account) body `{token}` → 200 `{workspaceName}`; email mismatch → 403 `INVITE_WRONG_ACCOUNT`; manager / in a workspace → 409 `LEAVE_WORKSPACE_FIRST`; bad/expired/revoked/used token → existing INVITE_INVALID / INVITE_EXPIRED. On success: `workspaceId` set, `joinRequest` cleared, invite marked accepted.

- [ ] **Step 1: Update/add tests**: create for an existing account in another or no workspace → 201 and email sent; for a member of this workspace → 409 ALREADY_MEMBER; lookup `hasAccount` true/false; join success (workspace set, joinRequest cleared, invite accepted); wrong account → 403 and invite still pending; manager → 409; employee already in a workspace → 409; expired → 410; unauthenticated → 401.
- [ ] **Step 2: Run** the invite tests — expect FAIL.
- [ ] **Step 3: Implement** (atomic user update filtered on `{_id, role: 'employee', workspaceId: null}`; null → 409).
- [ ] **Step 4: Run** `npx jest -i`, `npx tsc --noEmit` — green.
- [ ] **Step 5: Commit** `feat(invites): let existing accounts join a workspace by invite`

### Task 3: Frontend — sign-up choice, Join page, routing, leave

**Files:**
- Create: `frontend/lib/api/joinApi.ts`, `frontend/app/(join)/join/page.tsx` (+ `layout.tsx` if needed)
- Modify: `frontend/app/(auth)/sign-up/page.tsx`, `frontend/lib/api/authApi.ts` (`RegisterRequest.role`, optional `workspaceName`), `frontend/lib/auth/RoleGuard.tsx`, `frontend/components/app/AppSidebar.tsx` (employee "Leave workspace"), `frontend/lib/api/getFriendlyErrorMessage.ts`

**Interfaces:**
- Consumes Task 1's `/api/join` routes. Query key `['join']`.
- `joinApi = {status(), request(code), cancel(), leave()}`.
- `RoleGuard`: a signed-in **employee** whose `workspace` is null → `router.replace('/join')` (no sign-out). Keep the existing sign-out + message only for a manager without a workspace.
- `/join`: signed-in employee without a workspace only (signed out → `/sign-in`; has a workspace → `/my-tasks`; manager → `/overview`). States: form ("Workspace code", accepts `k7p-4qx`), pending (text + "Cancel request"), declined (text + form again). While pending, refetch every 15 s and refetch `me`; once `me.workspace` is set, go to `/my-tasks`. A "Sign out" link.
- Sign-up: radio group "I'm a leader" / "I'm an employee" (default leader); the workspace name field only shows (and is only required/sent) for leaders. After verification the existing flow continues; employees reach `/join` through sign-in + RoleGuard.
- Sidebar (employee only): "Leave workspace" → inline confirm "Leave {workspace}? Your open tasks stay with your leader." → `joinApi.leave()` → invalidate `me` → `/join`.

- [ ] **Step 1:** Implement the above.
- [ ] **Step 2: Run** `cd frontend && npm run lint && npm run build` — 0 problems, build OK.
- [ ] **Step 3: Commit** `feat(join): leader or employee sign-up, join page and leave workspace`

### Task 4: Frontend — Team page join code and requests, accept-invite for existing accounts

**Files:**
- Create: `frontend/lib/api/workspaceApi.ts`
- Modify: `frontend/app/(manager)/team/page.tsx`, `frontend/app/(auth)/accept-invite/page.tsx`, `frontend/lib/api/inviteApi.ts` (or wherever invite calls live: `lookup` gains `hasAccount`, new `join(token)`), `frontend/app/(auth)/sign-in/page.tsx` (`?next=`)

**Interfaces:**
- Consumes Task 1's `/api/workspace/*` and Task 2's invite routes. Query keys `['join-code']`, `['join-requests']`.
- Team page: "Join code" card — code shown as `XXX-XXX` in a large mono font, "Copy" button (clipboard, shows "Copied"), "Reset code" with inline confirm ("Anyone with the old code can no longer use it."). "Join requests" list — name, email, time, "Approve" / "Decline" (disabled while pending), empty state "No requests right now."; refetch every 30 s. Approving also invalidates any member list query the page uses.
- Accept-invite: lookup `hasAccount: false` → the existing create-account form (unchanged). `hasAccount: true` → if signed in as that email: "Join {workspace}" button → `inviteApi.join(token)` → `/my-tasks`; if signed out (or signed in as another account): "Sign in to join" → `/sign-in?next=/accept-invite?token=…` (signed in as another account shows the friendly INVITE_WRONG_ACCOUNT text and a sign-out link). LEAVE_WORKSPACE_FIRST shows "Leave your current workspace first."
- Sign-in: after success, if `next` is a same-site path (starts with `/` and not `//`), go there; otherwise `getHomePath`.

- [ ] **Step 1:** Implement the above.
- [ ] **Step 2: Run** `npm run lint && npm run build` — clean.
- [ ] **Step 3: Commit** `feat(team): join code, join requests and invites for existing accounts`
