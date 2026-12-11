# Step 8: Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** SchedFlow looks and reads like its own product everywhere (landing, sign-in, tab title), works on phones, has a dark appearance, ships demo seed data and an up-to-date README, and the deferred accessibility gaps are closed.

**Architecture:** Frontend-only changes for branding, the responsive app frame and the theme (CSS variables already drive every color; dark mode adds a `.dark` token set and a small persisted toggle). The demo seed is a standalone backend script (`npm run seed:demo`) built from a pure data builder so it can be tested without a database.

**Tech Stack:** Next.js 16, React 19, Tailwind v4 (CSS variables, `@custom-variant dark`), Express 4 + Mongoose 8, Jest.

**Spec:** `docs/superpowers/specs/2026-12-09-schedflow-design.md` — 6.5 (Sign-in copy, visual style, Midnight theme, Submit work on phones), 7 step 8.

## Global Constraints

- **Branding (exact copy):** product name "SchedFlow", tagline "A little clarity. A better flow." Browser title: `SchedFlow` (root metadata title template `%s · SchedFlow`, default `SchedFlow`; description "Assign work, track progress and review submissions in one calm place."). No "App name", "Auth Kit", "boilerplate" or starter-kit GitHub link anywhere a user can see (landing, auth panel, metadata, public header/footer). The kit's `/docs` page and its header link are removed.
- **Sign-in / auth panel:** left brand panel (lg and up, existing image + primary overlay kept) shows the wordmark "SchedFlow", headline "Less chasing. More clarity.", and a note card titled "Accountability without surveillance" with body "SchedFlow tracks task activity, not online presence." The sign-in form shows the line "Your account determines your role and access." under its heading. On phones the panel is hidden and a small "SchedFlow" wordmark sits above the form.
- **Landing (`/`):** hero headline "Less chasing. More clarity.", sub-copy "SchedFlow helps leaders assign work, see progress and review submissions — without watching anyone's screen.", buttons "Get started" (→ `/sign-up`) and "Sign in" (→ `/sign-in`); a three-card section "How it works": "Assign" ("Create boards, assign tasks with due dates and checklists."), "Track" ("See progress, overdue and stalled work at a glance."), "Review" ("Verify submitted work or send it back with a note."); footer "© {year} SchedFlow". Midnight theme tokens only (no `bg-white`/`text-black`/`gray-*`), works in dark mode.
- **Phone layout (< lg, 1024px):** the app frame (manager and employee layouts) shows a top bar with the wordmark and a "Menu" icon button (`aria-label="Open menu"`, `aria-expanded`, `aria-controls`) instead of the fixed sidebar; the button opens the same navigation as a full-height drawer (native `<dialog>` or focus-trapped panel; Escape and a "Close menu" button close it; choosing a link closes it; focus returns to the Menu button). From lg up the current sidebar is unchanged. Page padding drops to `p-4` on phones; "Assign task" stays visible. No horizontal scrolling at 375px on Overview, Team (the member table scrolls inside its own `overflow-x-auto` wrapper), Boards, Reports, My tasks and task pages.
- **Dark appearance:** a `.dark` token set for the Midnight theme (dark slate background `#0b1220`-ish, cards a step lighter, blue primary kept, sidebar unchanged or darker) replacing the kit's grayscale `.dark` block, `--page-gradient` for dark, `surface-card` shadow toned down in dark. Every text/background pair used by the app meets WCAG AA (4.5:1 text, 3:1 large text/UI). A toggle "Appearance" with options "System", "Light", "Dark" sits at the bottom of the sidebar (and in the phone drawer); choice stored in `localStorage` key `schedflow-theme`; "System" follows `prefers-color-scheme` live. An inline script in the root layout applies the class before paint (no flash). The auth pages and landing follow the same setting.
- **Deferred a11y/flow fixes:** (a) after "Keep working" in Submit work, focus returns to the "Submit work" button; (b) an unverified existing account invited by link keeps the invite `next` through verify-email (verify-email passes `next` on to sign-in / the redirect after verifying, using `safeNextPath`); (c) an employee with no workspace can open the account page (`/dashboard`) from `/join` (link "Account settings"); (d) `/join`'s status text is announced on first load (render the `aria-live` region empty first, then fill it).
- **Demo seed:** `backend/scripts/seed-demo.ts`, run with `npm run seed:demo` (backend). Requires env `DEMO_PASSWORD` (≥ 8 chars, fails with a clear message if missing; never printed). Creates, if absent, workspace "Northwind Studio" with manager `demo.manager@schedflow.test` (Maya Santos) and employees `demo.ana@`, `demo.ben@`, `demo.chloe@`, `demo.dev@schedflow.test` (Ana Reyes, Ben Cruz, Chloe Tan, Dev Patel — Dev deactivated), all verified; boards "Website relaunch" and "Q1 campaign"; 14 tasks covering every status (not_started, in_progress, blocked with reason, submitted with a submission, verified last week and this week, one sent back with a review note, one overdue, one stalled > 3 days, one self-added, one assigned to Dev so it needs reassigning), with matching ActivityEvents and dates relative to "now". If the demo manager already exists it prints "Demo data already exists. Run with --reset to recreate it." and exits 0; `--reset` deletes only data belonging to the demo workspace and the five demo users, then recreates. It never touches other users or workspaces. Data comes from a pure `buildDemoData(now: Date)` in `backend/scripts/demoData.ts` (no DB access) tested in `backend/tests/demoData.test.ts`. Prints a summary (counts and the demo emails, not the password).
- **README:** update `README.md` to describe SchedFlow (what it is, roles, features by page, stack, run locally incl. `npm run seed:demo` and `DEMO_PASSWORD`, tests command `npx jest -i --runTestsByPath tests/*.test.ts` with the OneDrive note, project structure, deployment env notes from `.env.example`). Keep license credit to the starter kit. No secrets.
- Theme tokens only; commits conventional with no `Co-Authored-By`/Claude attribution.

## Review Focus

1. **Phone drawer keyboard flow**: Tab stays inside the open drawer, Escape closes it, focus returns to Menu; the drawer doesn't stay open after navigating. Browser check.
2. **Theme flash and System mode**: reload in Dark shows no light flash; switching the OS scheme while on System updates live; a stored invalid value falls back to System. Browser check + code read.
3. **Dark contrast**: muted text, pills (Overdue, Stalled, Needs reassigning, Verified), chart bars, inputs and focus rings stay legible on dark cards. Browser check.
4. **Seed safety**: `--reset` scope is exactly the demo workspace + demo users; running twice without `--reset` is a no-op; missing `DEMO_PASSWORD` exits non-zero before any write. Test the builder; code read the delete filters.
5. **No kit leftovers**: grep the frontend for "App name", "Auth Kit", "boilerplate", "Tobikun" after Task 1. Check in Task 1.

---

### Task 1: Frontend — branding (landing, auth panel, metadata, kit leftovers)

**Files:** `frontend/app/layout.tsx` (metadata), `frontend/app/(public)/page.tsx`, `frontend/app/(public)/layout.tsx`, delete `frontend/app/(public)/docs/`, `frontend/app/(auth)/layout.tsx`, `frontend/app/(auth)/sign-in/page.tsx`.

- [ ] Implement per Global Constraints (Branding, Sign-in / auth panel, Landing). Remove now-unused kit components only if nothing else imports them.
- [ ] `cd frontend && npm run lint && npm run build`; `grep -rniE "app name|auth kit|boilerplate|tobikun" frontend/app frontend/components` → nothing user-facing.
- [ ] Commit `feat(brand): SchedFlow landing, sign-in panel and page titles`

### Task 2: Backend — demo seed

**Files:** create `backend/scripts/demoData.ts`, `backend/scripts/seed-demo.ts`, `backend/tests/demoData.test.ts`; modify `backend/package.json` (`"seed:demo": "tsx scripts/seed-demo.ts"`), `backend/.env.example` (`DEMO_PASSWORD=` with a comment).

- [ ] Failing tests for `buildDemoData(now)`: 1 workspace, 5 users (1 manager, 4 employees, Dev deactivated, all verified, unique `@schedflow.test` emails), 2 boards, 14 tasks; every status present; overdue/stalled/self-added/needs-reassigning/sent-back/verified-last-week/verified-this-week cases each present per the definitions in the spec (Overdue: dueDate < today and not submitted/verified; Stalled: in_progress/not_started and lastActivityAt > 72 h ago); every task's assignee is an employee in the data; dates relative to `now`.
- [ ] Implement builder + script (connect with the existing `connectDb`/env; hash `DEMO_PASSWORD` with bcrypt like sign-up; insert with models; `--reset` deletes by demo workspace id and demo emails only). Full backend suite + `npx tsc --noEmit`.
- [ ] Commit `feat(seed): demo workspace seed script`

### Task 3: Frontend — phone layout and deferred fixes

**Files:** `frontend/components/app/AppSidebar.tsx` (and a new `frontend/components/app/AppFrame.tsx` used by both layouts if it keeps them small), `frontend/app/(manager)/layout.tsx`, `frontend/app/(employee)/layout.tsx`, `frontend/components/team/MemberTable.tsx` (overflow wrapper if needed), `frontend/components/tasks/SubmitWorkSheet.tsx` (+ its caller for focus), `frontend/app/(auth)/verify-email/*`, `frontend/app/(join)/join/*`.

- [ ] Phone layout per Global Constraints; deferred fixes (a)–(d).
- [ ] `npm run lint && npm run build`.
- [ ] Commit `feat(layout): phone navigation drawer and deferred focus fixes`

### Task 4: Frontend — dark appearance

**Files:** `frontend/app/globals.css`, `frontend/app/layout.tsx` (inline theme script), new `frontend/lib/theme/theme.ts` (import-free: `resolveTheme(stored, prefersDark)`) + `theme.check.ts`, new `frontend/components/app/ThemeToggle.tsx`, `AppSidebar` / drawer to place it, auth layout and landing to place it if they need a toggle (a small one in the corner is fine).

- [ ] Self-check `resolveTheme`: 'dark'→dark, 'light'→light, 'system'+prefersDark→dark, invalid→system behaviour.
- [ ] Tokens, toggle, no-flash script; check contrast of the token pairs (compute ratios; list them in the report).
- [ ] `node lib/theme/theme.check.ts && npm run lint && npm run build`.
- [ ] Commit `feat(theme): dark appearance with system, light and dark options`

### Task 5: README

**Files:** `README.md` (and fix any stale step numbering / kit wording in `CONTRIBUTING.md` only if it misdescribes the app).

- [ ] Write per Global Constraints; every command copied from package scripts; feature list matches what exists.
- [ ] Commit `docs: describe SchedFlow in the README`
