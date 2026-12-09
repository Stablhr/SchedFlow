# Step 1: Roles, Workspace and Invites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A manager signs up and gets a workspace, invites employees by email, an invited employee sets a password and signs in, and each role lands on its own home page.

**Architecture:** Extend the kit's existing `User` model with `role`, `workspaceId` and `status`. Add `Workspace` and `Invite` models following the kit's routes → controllers → services → repositories layering. A new `loadMember` middleware reads the signed-in user from the database on every SchedFlow request (so role changes and deactivation apply immediately) and puts `req.member = {userId, role, workspaceId}` on the request; every later step scopes queries by `req.member.workspaceId`. The JWT stays as the kit issues it.

**Tech Stack:** Express 4, Mongoose 8, Zod 3, Jest 30 + ts-jest (repository mocks, like `backend/tests/auth.refresh.test.ts`), Next.js 16 App Router, TanStack Query 5, shadcn/ui.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` (sections 6.1, 6.2, 7 step 1)

## Global Constraints

- Keep the kit's layering and style: Zod DTO + `validate()` on every body, `ApiError(status, ErrorCodes.X, message)`, repositories are the only place that touches Mongoose models.
- Every workspace-scoped query takes `workspaceId` from `req.member`, never from the request body, params or query.
- Invite tokens: 32 random bytes, hex; store only the SHA-256 hash; expire after **7 days**; single use.
- Invited accounts are always `role: 'employee'`; sign-up accounts are always `role: 'manager'`.
- One workspace per employee: an email that already belongs to a user cannot be invited.
- Emails are compared lowercase and trimmed everywhere.
- Password rules are the kit's existing `passwordSchema` (8+ chars, upper, lower, digit, special).
- Commits follow Conventional Commits; no `Co-Authored-By` trailer for Claude.
- Copy uses the prototype's voice: product name "SchedFlow".
- Look follows the reference UI (spec 6.5): soft pink-to-lilac gradient background, white rounded cards with soft shadows, pill-shaped nav items and tabs, near-black primary buttons and active pills. Set these once as theme tokens in `frontend/app/globals.css` (Task 4) so later steps reuse them.

## Review Focus

1. **Email already a user, or invited by another workspace** → creating the invite fails with 409 `EMAIL_EXISTS` (user) or `ALREADY_INVITED` (pending invite in another workspace); no email is sent. Tests in Task 3.
2. **Invite link reused, revoked or expired** → lookup and accept fail with `INVITE_INVALID` / `INVITE_EXPIRED`; no account is created. Tests in Task 3.
3. **Email casing** (`Ana@X.com` vs `ana@x.com`) → treated as the same person for invite and existing-user checks. Test in Task 3.
4. **Manager revokes another workspace's invite id** → 404 `NOT_FOUND`, nothing changes. Test in Task 3.
5. **SMTP fails while sending an invite** → the invite is deleted and the error is returned, so no unusable pending invite remains. Test in Task 3.

---

## File Structure

Backend (`backend/`):
- Create `api/models/Workspace.model.ts`, `api/repositories/workspace.repository.ts`
- Modify `api/models/User.model.ts` (role, workspaceId, status)
- Modify `api/repositories/user.repository.ts` (new create shape, `findByIdLean`)
- Modify `api/dtos/auth.dto.ts` (`workspaceName` on register)
- Modify `api/services/auth.service.ts` (register creates workspace; login blocks deactivated; `getMe`)
- Modify `api/controllers/auth.controller.ts` (`me` returns profile; login returns role)
- Create `api/middleware/member.ts` (`loadMember`, `requireRole`)
- Create `api/models/Invite.model.ts`, `api/repositories/invite.repository.ts`, `api/templates/inviteEmail.ts`, `api/dtos/invite.dto.ts`, `api/services/invite.service.ts`, `api/controllers/invite.controller.ts`, `api/routes/invite.routes.ts`
- Modify `api/routes/index.ts`, `api/constants/errorCodes.ts`, `api/config/env.ts`, `.env.example`
- Tests: `tests/auth.register.test.ts`, `tests/member.middleware.test.ts`, `tests/invite.service.test.ts`

Frontend (`frontend/`):
- Modify `lib/api/authApi.ts`, `lib/auth/redirects.ts`, `app/(auth)/sign-in/page.tsx`, `app/(auth)/layout.tsx`, `app/(auth)/sign-up/page.tsx`, `app/(admin)/layout.tsx`, `app/(user)/layout.tsx`, `lib/api/getFriendlyErrorMessage.ts`
- Create `lib/api/inviteApi.ts`, `lib/auth/RoleGuard.tsx`, `components/app/AppSidebar.tsx`
- Create `app/(manager)/layout.tsx`, `app/(manager)/overview/page.tsx`, `app/(manager)/team/page.tsx`
- Create `app/(employee)/layout.tsx`, `app/(employee)/my-tasks/page.tsx`
- Create `app/(auth)/accept-invite/page.tsx`

---

### Task 1: Workspace model and manager sign-up

**Files:**
- Create: `backend/api/models/Workspace.model.ts`, `backend/api/repositories/workspace.repository.ts`
- Modify: `backend/api/models/User.model.ts`, `backend/api/repositories/user.repository.ts`, `backend/api/dtos/auth.dto.ts`, `backend/api/services/auth.service.ts:85-152`
- Test: `backend/tests/auth.register.test.ts`

**Interfaces:**
- Produces:
  - `type Role = 'manager' | 'employee'`, `type MemberStatus = 'active' | 'deactivated'` exported from `User.model.ts`
  - `UserDocument` gains `role: Role` (required, default `'manager'`), `workspaceId: Types.ObjectId | null` (indexed), `status: MemberStatus` (default `'active'`)
  - `WorkspaceDocument { name: string; ownerId: Types.ObjectId; createdAt; updatedAt }`, collection `workspaces`
  - `workspaceRepository.create({_id?, name, ownerId}): Promise<WorkspaceDocument>`, `workspaceRepository.findById(id: string)`, `workspaceRepository.deleteById(id: string)`
  - `registerDto` gains `workspaceName: z.string().trim().min(1).max(80)`

- [ ] **Step 1: Write the failing tests** in `tests/auth.register.test.ts`, mocking `user.repository`, `workspace.repository` and `email.service` the same way `auth.refresh.test.ts` does.

```ts
it('creates a workspace owned by the new manager', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedUsers.create.mockImplementation(async d => ({...d, id: String(d._id)}) as any);
  mockedWorkspaces.create.mockImplementation(async d => d as any);

  await authService.register({...validInput, workspaceName: 'Dynamic VA'});

  const ws = mockedWorkspaces.create.mock.calls[0][0];
  const user = mockedUsers.create.mock.calls[0][0];
  expect(ws.name).toBe('Dynamic VA');
  expect(String(ws.ownerId)).toBe(String(user._id));
  expect(String(user.workspaceId)).toBe(String(ws._id));
  expect(user.role).toBe('manager');
});

it('rejects a taken email without creating a workspace', async () => {
  mockedUsers.findByEmail.mockResolvedValue({id: 'u1'} as any);
  await expect(authService.register({...validInput, workspaceName: 'X'}))
    .rejects.toMatchObject({statusCode: 409, code: 'EMAIL_EXISTS'});
  expect(mockedWorkspaces.create).not.toHaveBeenCalled();
});

it('removes the workspace if creating the user fails', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedWorkspaces.create.mockImplementation(async d => d as any);
  mockedUsers.create.mockRejectedValue(Object.assign(new Error('dup'), {code: 11000, keyValue: {email: 'a'}}));
  await expect(authService.register({...validInput, workspaceName: 'X'})).rejects.toBeDefined();
  expect(mockedWorkspaces.deleteById).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd backend && npx jest tests/auth.register.test.ts`
Expected: FAIL (workspace repository module not found)

- [ ] **Step 3: Implement.** Add the models, repository and DTO field above. In `authService.register`, accept `workspaceName`; generate `userId = new Types.ObjectId()` and `workspaceId = new Types.ObjectId()` up front, create the workspace `{_id: workspaceId, name, ownerId: userId}` first, then the user with `{_id: userId, role: 'manager', workspaceId, status: 'active'}`; if user creation throws, call `workspaceRepository.deleteById(workspaceId)` before rethrowing through the existing duplicate-key handling.

- [ ] **Step 4: Run to verify they pass**

Run: `cd backend && npx jest`
Expected: all suites PASS (including the existing `auth.refresh.test.ts`)

- [ ] **Step 5: Commit**

```bash
git add backend/api backend/tests/auth.register.test.ts
git commit -m "feat(auth): create a workspace when a manager signs up"
```

---

### Task 2: Member middleware, role-aware login and `/me`

**Files:**
- Create: `backend/api/middleware/member.ts`
- Modify: `backend/api/services/auth.service.ts:301-343` (login), `backend/api/controllers/auth.controller.ts` (`me`, `login`), `backend/api/routes/auth.routes.ts` (`/me`), `backend/api/repositories/user.repository.ts`, `backend/api/constants/errorCodes.ts`
- Test: `backend/tests/member.middleware.test.ts`

**Interfaces:**
- Consumes: `UserDocument.role/workspaceId/status` (Task 1), `requireAuth` setting `req.auth = {userId, type}`
- Produces:
  - `req.member?: {userId: string; role: Role; workspaceId: string}` (global Express augmentation in `member.ts`)
  - `loadMember: RequestHandler` — use after `requireAuth`
  - `requireRole(role: Role): RequestHandler` — use after `loadMember`
  - `ErrorCodes.ACCOUNT_DEACTIVATED`, `ErrorCodes.NO_WORKSPACE`, `ErrorCodes.NOT_FOUND`
  - `GET /api/auth/me` for `type: 'user'` → `{user: {id, type: 'user', role, firstName, lastName, email, workspace: {id, name}}}`; for admin unchanged `{user: {id, type: 'admin'}}`
  - `POST /api/auth/login` response `user` gains `role?: Role` (absent for admin)

- [ ] **Step 1: Write the failing tests** (`userRepository.findById` and `workspaceRepository.findById` mocked; call the middleware with fake `req`, `res`, `next`):

```ts
it('sets req.member for an active user', async () => { /* role 'employee', workspaceId 'w1' */
  expect(next).toHaveBeenCalledWith(); expect(req.member).toEqual({userId: 'u1', role: 'employee', workspaceId: 'w1'});
});
it('rejects admin tokens with 403 FORBIDDEN', ...);           // req.auth.type === 'admin'
it('rejects a deactivated user with 403 ACCOUNT_DEACTIVATED', ...);
it('rejects a user without a workspace with 403 NO_WORKSPACE', ...);
it('rejects a deleted user with 401 UNAUTHORIZED', ...);       // findById → null
it('requireRole("manager") rejects an employee with 403 FORBIDDEN', ...);
it('login rejects a deactivated user with 403 ACCOUNT_DEACTIVATED even with the right password', ...);
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd backend && npx jest tests/member.middleware.test.ts`
Expected: FAIL (module `../api/middleware/member` not found)

- [ ] **Step 3: Implement** `loadMember`, `requireRole`, the three error codes, the deactivated check in `login` (after password match, before issuing tokens), `authService.getMe(userId)` returning the `/me` shape above, and switch the `/me` route to `requireAuth` → controller calling `getMe` for users.

- [ ] **Step 4: Run to verify they pass**

Run: `cd backend && npx jest`
Expected: all suites PASS

- [ ] **Step 5: Commit**

```bash
git add backend/api backend/tests/member.middleware.test.ts
git commit -m "feat(auth): add member middleware and role-aware me endpoint"
```

---

### Task 3: Invites API

**Files:**
- Create: `backend/api/models/Invite.model.ts`, `backend/api/repositories/invite.repository.ts`, `backend/api/templates/inviteEmail.ts`, `backend/api/dtos/invite.dto.ts`, `backend/api/services/invite.service.ts`, `backend/api/controllers/invite.controller.ts`, `backend/api/routes/invite.routes.ts`
- Modify: `backend/api/routes/index.ts`, `backend/api/constants/errorCodes.ts`, `backend/api/config/env.ts`, `backend/.env.example`
- Test: `backend/tests/invite.service.test.ts`

**Interfaces:**
- Consumes: `loadMember`, `requireRole` (Task 2); `userRepository.findByEmail/create`, `workspaceRepository.findById` (Task 1); `emailService.sendEmail`; `passwordSchema` from `auth.dto.ts` (export it)
- Produces:
  - `InviteDocument { workspaceId, email, firstName, lastName, tokenHash (unique), expiresAt, acceptedAt: Date|null, revokedAt: Date|null, invitedBy, createdAt }`, collection `invites`
  - `ErrorCodes.ALREADY_INVITED`, `ErrorCodes.INVITE_INVALID`, `ErrorCodes.INVITE_EXPIRED`
  - `env.APP_URL` (`z.string().url().default('http://localhost:3000')`); add `APP_URL=http://localhost:3000` to `.env.example`
  - `inviteService.create(member, {email, firstName, lastName}) → {id, email, firstName, lastName, expiresAt}`
  - `inviteService.listPending(workspaceId) → same shape[]` (not accepted, not revoked, not expired; newest first)
  - `inviteService.revoke(workspaceId, inviteId) → void`
  - `inviteService.lookup(token) → {email, firstName, workspaceName}`
  - `inviteService.accept(token, password) → {email}`
  - Routes: `POST /api/invites`, `GET /api/invites`, `DELETE /api/invites/:id` (all `requireAuth, loadMember, requireRole('manager')`, `authActionLimiter`); `POST /api/invites/lookup {token}`, `POST /api/invites/accept {token, password}` (public, `authLimiter`)
  - Invite link: `${env.APP_URL}/accept-invite?token=<raw token>`

- [ ] **Step 1: Write the failing tests** (mock invite, user, workspace repositories and email service):

```ts
it('stores only a hash and emails a link with the raw token', async () => {
  await inviteService.create(manager, {email: 'Ana@X.com', firstName: 'Ana', lastName: 'Reyes'});
  const saved = mockedInvites.create.mock.calls[0][0];
  const html = mockedEmail.sendEmail.mock.calls[0][0].html;
  const raw = /token=([a-f0-9]{64})/.exec(html)![1];
  expect(saved.tokenHash).toBe(createHash('sha256').update(raw).digest('hex'));
  expect(saved.email).toBe('ana@x.com');
  expect(saved.expiresAt.getTime() - Date.now()).toBeGreaterThan(7 * 864e5 - 5000);
});
it('rejects an email that already has an account (409 EMAIL_EXISTS) and sends nothing', ...);
it('rejects an email with a pending invite in another workspace (409 ALREADY_INVITED)', ...);
it('re-inviting in the same workspace revokes the old pending invite and sends a new one', ...);
it('deletes the invite and rethrows when the email fails to send', ...);
it('revoke with an invite from another workspace throws 404 NOT_FOUND', ...);
it('lookup of an unknown, revoked or accepted token throws 400 INVITE_INVALID', ...);
it('lookup of an expired token throws 410 INVITE_EXPIRED', ...);
it('accept creates a verified, active employee in the invite workspace and marks it accepted', async () => {
  // expect userRepository.create called with {email: 'ana@x.com', role: 'employee', workspaceId: invite.workspaceId,
  //   isVerified: true, status: 'active', firstName: 'Ana', lastName: 'Reyes'} and passwordHash !== password
  // expect inviteRepository.markAccepted called with invite id
});
it('acceptInviteDto rejects a weak password', () => {
  expect(acceptInviteDto.safeParse({token: 'a'.repeat(64), password: 'password'}).success).toBe(false);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd backend && npx jest tests/invite.service.test.ts`
Expected: FAIL (module `../api/services/invite.service` not found)

- [ ] **Step 3: Implement** the model, repository (`create`, `findByTokenHash`, `findPendingByEmail(email)`, `findByIdInWorkspace(id, workspaceId)`, `listPending(workspaceId)`, `revoke(id)`, `markAccepted(id)`, `deleteById(id)`), the email template (subject `You're invited to <workspace> on SchedFlow`, button to the link, "This link expires in 7 days"), DTOs (`createInviteDto`: email, firstName, lastName; `inviteTokenDto`: token 64 hex chars; `acceptInviteDto`: token + `passwordSchema`), service, controller and routes. Mount with `router.use('/invites', inviteRoutes)`.

- [ ] **Step 4: Run to verify they pass**

Run: `cd backend && npx jest`
Expected: all suites PASS

- [ ] **Step 5: Commit**

```bash
git add backend/api backend/tests/invite.service.test.ts backend/.env.example
git commit -m "feat(invites): let managers invite employees by email"
```

---

### Task 4: Role-based routing, sign-up workspace field and app shells

**Files:**
- Modify: `frontend/app/globals.css` (reference-UI theme tokens), `frontend/lib/api/authApi.ts`, `frontend/lib/auth/redirects.ts`, `frontend/app/(auth)/sign-up/page.tsx`, `frontend/app/(auth)/sign-in/page.tsx:30-40`, `frontend/app/(auth)/layout.tsx`, `frontend/app/(admin)/layout.tsx`, `frontend/app/(user)/layout.tsx`, `frontend/lib/api/getFriendlyErrorMessage.ts`
- Create: `frontend/lib/auth/RoleGuard.tsx`, `frontend/components/app/AppSidebar.tsx`, `frontend/app/(manager)/layout.tsx`, `frontend/app/(manager)/overview/page.tsx`, `frontend/app/(employee)/layout.tsx`, `frontend/app/(employee)/my-tasks/page.tsx`

**Interfaces:**
- Consumes: `/api/auth/me` and `/api/auth/login` shapes (Task 2); `registerDto.workspaceName` (Task 1)
- Produces:
  - `MeResponse.user` type matching Task 2; `RegisterRequest.workspaceName: string`
  - `getHomePath(user: {type: 'admin' | 'user'; role?: 'manager' | 'employee'}): string` → `/admin/dashboard` | `/overview` | `/my-tasks` (replaces `getDashboardPath` at every call site)
  - `<RoleGuard allow="manager" | "employee">` — client component: redirects signed-out users to `/sign-in`, other roles to `getHomePath`, shows `<Loading />` meanwhile (same logic as the current `(user)/layout.tsx`)
  - `<AppSidebar role="manager" | "employee">` — brand "SchedFlow", tagline "A little clarity. A better flow.", workspace name from `/me`, links: manager → Overview `/overview`, Team `/team`, Boards `/boards`, Reports `/reports`; employee → My tasks `/my-tasks`; footer note "Clarity, not surveillance. Only task updates are tracked. No screenshots or keystrokes."; sign-out button using `useLogout`
  - Friendly messages for `ACCOUNT_DEACTIVATED`, `NO_WORKSPACE`, `ALREADY_INVITED`, `INVITE_INVALID`, `INVITE_EXPIRED`

- [ ] **Step 1: Implement** the changes above. Sign-up gets a required "Workspace name" field (placeholder "e.g. Dynamic VA") sent as `workspaceName`. `(user)/dashboard` stays as the account settings page, reachable by both roles. `/overview` shows the heading "Your team, in the flow." and a "Coming in step 5" placeholder; `/my-tasks` shows "A little focus goes a long way." and a placeholder. `/boards` and `/reports` links may 404 until their steps.

- [ ] **Step 2: Verify build and lint**

Run: `cd frontend && npm run lint && npm run build`
Expected: both succeed with no errors

- [ ] **Step 3: Verify by hand** (backend `npm run dev`, frontend `npm run dev`): sign up with a workspace name → verify email code → sign in → lands on `/overview` with the workspace name in the sidebar. Sign in as the seeded admin → `/admin/dashboard`. Visiting `/my-tasks` as the manager redirects to `/overview`.

- [ ] **Step 4: Commit**

```bash
git add frontend
git commit -m "feat(app): route managers and employees to their own home pages"
```

---

### Task 5: Team invite screen and accept-invite page

**Files:**
- Create: `frontend/lib/api/inviteApi.ts`, `frontend/app/(manager)/team/page.tsx`, `frontend/app/(auth)/accept-invite/page.tsx`

**Interfaces:**
- Consumes: invite routes and shapes (Task 3), `RoleGuard`/`AppSidebar` (Task 4)
- Produces:
  - `inviteApi.create({email, firstName, lastName})`, `inviteApi.listPending()`, `inviteApi.revoke(id)`, `inviteApi.lookup(token)`, `inviteApi.accept({token, password})`
  - TanStack Query key `['invites', 'pending']`, invalidated after create and revoke (step 6 builds the full Team page around this)

- [ ] **Step 1: Implement** `/team`: heading "A team view, not a check-in.", an "Invite member" form (first name, last name, email), and a "Pending invites" list showing name, email, "Expires <date>", and a Revoke button with a confirm. Errors use `getFriendlyErrorMessage`. `/accept-invite?token=…`: calls `lookup` on load; on success shows "Join <workspaceName> on SchedFlow", the email (read-only), password and confirm-password fields with the kit's password rules; on accept, redirect to `/sign-in?email=<email>` with the email pre-filled. On `INVITE_INVALID`/`INVITE_EXPIRED` show the friendly message and "Ask your manager to send a new invite."

- [ ] **Step 2: Verify build and lint**

Run: `cd frontend && npm run lint && npm run build`
Expected: both succeed

- [ ] **Step 3: Verify the whole step by hand:** as a manager, invite an email you can read → the email arrives with a link → open it in a private window → set a password → sign in → lands on `/my-tasks` with the manager's workspace name. Re-open the same link → "This invite is no longer valid". Invite the same email again → `EMAIL_EXISTS` message. Revoke a second pending invite → it disappears and its link no longer works.

- [ ] **Step 4: Commit**

```bash
git add frontend
git commit -m "feat(team): invite employees and accept invites"
```
