# UI polish: Account, first run, consistency

## Why
A design critique (2026-12-15) found the app looks unfinished in places a capstone panel will click: the Account area is placeholders with a broken logo, a new manager lands on four zeros and dead ends, and page styling is uneven. Goal: every screen looks deliberate and a new manager knows what to do first.

## Goals
1. **Account page** at `/account`, inside the normal app frame (`AppFrame`), for managers and employees.
   - Profile: name, email, role, workspace, read-only.
   - Password: current, new (live `PasswordRequirements` checklist), confirm (paste blocked, same as sign-up), using the existing `POST /api/auth/password`.
   - Display: the existing `ThemeToggle`.
   - Sidebar "Account" links to `/account`; `/dashboard` redirects there. Remove the `dashboard` parallel-route tabs, their separate sidebar and the `/assets/logo.png` image.
2. **First run on Overview** (manager): a "Get started" card with three steps, each linking to where it is done and checked when done: create a board, add people (invite or join code), assign the first task. Hidden once all three are done. "Assign task" is disabled with the hint "Create a board and add someone first." until a board and at least one active member exist.
3. **Consistency**
   - Shared page header: title = page name, slogan as a smaller line under it, optional action on the right. Used on all manager and employee pages. "Assign task" moves from the manager layout into the header of manager pages.
   - `--radius` from 1.25rem to about 0.75rem (cards ~16px).
   - Default button height 40px; on phone every tap target ≥ 44px (menu button, text-link actions such as "View team" become buttons).
   - Team page: one "Add people" card with invite form and join code side by side, above the member list.
   - Reports: "Export CSV" becomes an outline button with a download icon.

## Non-goals
- Editing name or email (no backend endpoint).
- Employee-only redesign beyond the shared header.
- Backend changes.

## Approaches
One sensible way for each part, so no alternatives were weighed in depth:
- Account: reuse `AppFrame` + existing components, rather than repairing the separate dashboard frame (two frames was the problem).
- First run: derive steps from data the Overview and boards queries already load, rather than storing an "onboarding done" flag (no backend change, always accurate).
- Consistency: one shared header component and token changes in `globals.css` / the button component, rather than per-page edits.
Approved by the user on 2026-12-15, with Account = profile + password + display.

## Left to the builder
Exact copy of slogans (keep today's), the header component name and file, where first-run data comes from, how the disabled "Assign task" is announced to screen readers, and the exact radius value within 0.6–0.8rem.
