<h1 align="center">SchedFlow</h1>

<p align="center">
  <b>A project management system that lets team leaders and managers see their team, its boards and its progress in one place.</b>
</p>

<p align="center">
  <a href="#-features">Features</a> ·
  <a href="#-run-it-locally">Run it locally</a> ·
  <a href="#-constraints">Constraints</a> ·
  <a href="#-important-info">Important info</a>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="Express" src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?logo=mongodb&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" />
</p>

---

## 📋 What it's about

SchedFlow is a project management web app for small teams. A **manager** (team leader) assigns tasks with a clear definition of "done", **employees** do the work and submit evidence, and the manager reviews and **verifies** it.

The goal is accountability without surveillance: the app records task activity only (status changes, checklist ticks, submissions). It never tracks screens, keystrokes, location or who is online. Reports count verified tasks only and never rank people.

| Role | How they get in | What they can do |
| --- | --- | --- |
| **Manager** | Signs up at `/sign-up`, names a workspace and verifies their email | Creates boards and tasks, invites people, approves join requests, reviews submitted work, sees Overview, Team and Reports |
| **Employee** | Signs up, then joins with the workspace's join code (approved by the manager) or an invite link | Sees only their own tasks, updates status and checklists, submits work, can add their own tasks |

A task moves through: Not started, In progress, Blocked (with a reason), Submitted, Verified. The manager can send a submission back with a note. Tasks are flagged **Overdue** (past due date and not yet submitted) or **Stalled** (no activity for 72 hours).

## ✨ Features

**Accounts**
- Sign up with a 6-digit email verification code, sign in with secure HTTP-only cookies that refresh automatically, forgot and change password.
- Separate manager and employee areas; protected pages redirect people who aren't allowed in.
- Join a workspace by join code (manager approves or declines) or by an emailed invite link. The manager can reset the join code and revoke invites.

**Manager pages**
- **Overview:** counters and lists for the team's work at a glance, including overdue, stalled and blocked tasks.
- **Boards:** create, rename and archive boards; assign tasks with due date, priority, checklist and an "attachment required" option; edit, reassign and archive tasks.
- **Reviews:** list of submitted work; open a submission, view its files, then verify it or send it back with a note.
- **Team:** see members and their workload, deactivate and reactivate members (their open tasks can be reassigned).
- **Reports:** pick a week, see verified-task counters and a completions chart, and export the week to CSV.

**Employee pages**
- **My tasks:** your assigned tasks and boards, status changes, checklist ticks, and adding your own tasks.
- **Submit work:** a summary plus optional files (stored privately on Cloudinary) for the manager to review.

**General**
- **Appearance:** System, Light or Dark, chosen in Account → Settings. The choice is saved in the browser, and System follows your device on every page.
- **Works on phones:** the sidebar becomes a menu drawer on small screens.
- **Clear error messages:** server errors are turned into plain messages the user can act on.

## 🧰 Skills and technologies

| Area | What we used and why |
| --- | --- |
| **Frontend** | Next.js 16 (App Router) and React 19 for pages and routing; Tailwind CSS 4 and shadcn/ui for accessible, consistent components; TanStack Query 5 for loading and caching server data; Axios with interceptors that refresh the session automatically. |
| **Backend** | Express 4 REST API in TypeScript, with a layered structure (routes → controllers → services → repositories) so features stay easy to add. |
| **Database** | MongoDB with Mongoose 8. |
| **Security** | bcrypt password hashing, JWT access and refresh tokens with rotation, CSRF protection, Helmet security headers, CORS allow-list, rate limiting and input sanitization. |
| **Validation** | Zod schemas check every request body before it reaches the business logic. |
| **Email** | Nodemailer with HTML templates for verification and password reset codes. |
| **Files** | Cloudinary for private task submission files (optional; without it only summary-only submissions work). |
| **Testing** | Jest and Supertest for API tests; small `*.check.ts` self-check scripts for frontend logic. |
| **Logging** | Pino structured logs. |
| **Deployment** | Set up for Vercel; the frontend and backend deploy separately. |

## 🚧 Constraints

These limits are on purpose:

| Limit | Value | Why |
| --- | --- | --- |
| Password rules | At least 8 characters, with an uppercase letter, a lowercase letter, a digit and a special character | Makes accounts harder to guess |
| Email codes | Expire after 10 minutes | A leaked code is only useful for a short time |
| Sessions | Access token lasts 15 minutes; refresh token lasts 7 days and is replaced each time it is used | A stolen token stops working quickly |
| Sign-in, sign-up and code requests | 5 requests per 15 minutes | Slows down password guessing and email spam |
| Other account actions | 30 requests per 15 minutes (refresh, logout, change password) | Stops abuse without bothering normal users |
| Request size | JSON bodies up to 10 KB | Blocks oversized payloads |

Known limitations:
- One manager per workspace, and an employee belongs to one workspace.
- No email or push notifications for assignments or reviews.
- Rate limiting can be turned off with `RATE_LIMIT_ENABLED=false` for local testing; keep it on in production.

## 🚀 Run it locally

**You need:** Node.js 18 or newer, a MongoDB database (local or Atlas), and SMTP email credentials (for example Gmail, Resend or Mailtrap). Cloudinary keys are optional.

1. **Clone the repo**

   ```bash
   git clone https://github.com/Stablhr/SchedFlow.git
   cd SchedFlow
   ```

2. **Set up the backend**

   ```bash
   cd backend
   npm install
   cp .env.example .env
   ```

   Fill in `backend/.env`. Generate the two JWT secrets with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   | Variable | What to put there |
   | --- | --- |
   | `PORT`, `NODE_ENV` | `5000` and `development` for local work |
   | `JWT_SECRET`, `JWT_REFRESH_SECRET` | Two different generated secrets |
   | `MONGO_URI` | Your MongoDB connection string |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Your email provider's SMTP settings |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Set all three or none. Needed for file attachments on submissions |
   | `COOKIE_SECURE`, `COOKIE_SAMESITE` | `false` and `strict` locally |
   | `CORS_ORIGINS` | `http://localhost:3000` |
   | `APP_URL` | Frontend URL used in invite email links; `http://localhost:3000` locally |
   | `RATE_LIMIT_ENABLED` | `false` while testing locally, `true` in production |
   | `DEMO_PASSWORD` | Only for the demo seed below. At least 8 characters; it becomes the password of every demo account |

3. **Start the backend:** runs at `http://localhost:5000`

   ```bash
   npm run dev
   ```

4. **Set up and start the frontend** in a second terminal: runs at `http://localhost:3000`

   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```

   The default `NEXT_PUBLIC_API_URL=http://localhost:5000/api` works for local development. Keep the `http://` or `https://` part, or every API call returns 404.

5. **Load demo data (optional)** from `backend/`:

   ```bash
   npm run seed:demo
   ```

   Creates the workspace "Northwind Studio" with manager `demo.manager@schedflow.test`, four employees (`demo.ana@`, `demo.ben@`, `demo.chloe@`, `demo.dev@schedflow.test`), two boards and 14 tasks in every status. Sign in with the password you set in `DEMO_PASSWORD`. If the demo data already exists it does nothing; run `npm run seed:demo -- --reset` to delete and recreate only the demo workspace and demo users. `--reset` stops without deleting anything if a real (non-demo) user has joined or requested to join the demo workspace.

6. **Run the tests**

   ```bash
   cd backend
   npx jest -i --runTestsByPath tests/*.test.ts
   ```

   PowerShell and cmd don't expand the glob, so in PowerShell use:

   ```powershell
   npx jest -i --runTestsByPath (Get-ChildItem tests/*.test.ts).FullName
   ```

   `npm test` also works, but when the repo is inside a OneDrive folder plain `jest` can miss some test files, so use the command above. Frontend logic self-checks run with Node, from `frontend/`, for example `node lib/tasks/flags.check.ts` (others: `lib/tasks/time.check.ts`, `lib/tasks/fileRules.check.ts`, `lib/reports/csv.check.ts`, `lib/auth/redirects.check.ts`, `lib/theme/theme.check.ts`).

### Scripts

| Where | Command | What it does |
| --- | --- | --- |
| backend | `npm run dev` | Start the API with hot reload |
| backend | `npm run build` / `npm start` | Compile TypeScript / run the compiled server |
| backend | `npm run lint` / `npm test` | Lint / run Jest tests |
| backend | `npm run seed:demo` | Load the demo workspace (needs `DEMO_PASSWORD`; add `-- --reset` to recreate) |
| frontend | `npm run dev` | Start the Next.js dev server |
| frontend | `npm run build` / `npm start` | Build / run the production app |
| frontend | `npm run lint` | Lint |

## 📌 Important info

### Project structure

```
SchedFlow/
├── frontend/                   # Next.js app
│   ├── app/
│   │   ├── (public)/           # Landing page
│   │   ├── (auth)/             # Sign in, sign up, verify email, forgot/reset password, accept invite
│   │   ├── (join)/             # Join a workspace by code
│   │   ├── (manager)/          # Overview, boards, tasks, reviews, team, reports
│   │   ├── (employee)/         # My tasks and submit work
│   │   └── (user)/dashboard/   # Account page
│   ├── components/             # shadcn/ui and app components
│   └── lib/                    # API client, hooks, providers, helpers and *.check.ts self-checks
├── backend/                    # Express API
│   ├── api/
│   │   ├── config/             # Database and environment config
│   │   ├── routes/             # URL routes
│   │   ├── controllers/        # Request handlers
│   │   ├── services/           # Business logic
│   │   ├── repositories/       # Database access
│   │   ├── models/             # Mongoose models
│   │   ├── dtos/               # Zod validation schemas
│   │   ├── middleware/         # Auth, rate limit, sanitize, errors
│   │   └── templates/          # Email templates
│   ├── scripts/                # Demo seed
│   └── tests/                  # Jest + Supertest tests
└── docs/                       # Setup notes, design spec and step plans
```

### API routes

Auth routes live under `/api/auth` (register, verify, resend-verification, login, refresh, logout, me, csrf, password change, forgot/reset password). The rest of the API:

| Area | Route prefix files | What it covers |
| --- | --- | --- |
| Workspace | `workspace.routes.ts` | Join code, join requests (approve / decline) |
| Join | `join.routes.ts` | Employee asks to join, cancels or leaves |
| Invites | `invite.routes.ts` | Create, list, revoke, look up and accept invites |
| Members | `member.routes.ts` | Member list, team view, deactivate / reactivate |
| Boards | `board.routes.ts` | List, create, update, archive |
| Tasks | `task.routes.ts` | Create, list, edit, reassign, review, archive |
| My work | `my.routes.ts` | Employee's own boards and tasks, status, checklist, uploads and submissions |
| Reviews | `review.routes.ts`, `submission.routes.ts` | Pending reviews and private attachment links |
| Overview / Reports | `overview.routes.ts`, `report.routes.ts` | Dashboard data and weekly report |

See `backend/api/routes/` for the exact paths.

### Deployment

The frontend and backend deploy separately. The backend includes a `vercel.json`. Set `NEXT_PUBLIC_API_URL` (with `https://`) on the frontend, and `NEXT_PUBLIC_SITE_URL` (the public frontend URL) so link-preview and icon URLs are absolute; empty falls back to `http://localhost:3000`. In production, set every backend variable from `backend/.env.example` in the hosting dashboard (leave `DEMO_PASSWORD` unset), with `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, `RATE_LIMIT_ENABLED=true`, `CORS_ORIGINS` and `APP_URL` set to the frontend URL. Don't use `*` for `CORS_ORIGINS`; it doesn't work with cookies.

### Security notes

- Never commit `.env` files; only `.env.example` belongs in the repo.
- The demo accounts use fake `.test` addresses and the password you choose; don't seed demo data into a real production database.

### Commit convention

We use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `chore:` and others. See [.github/COMMIT_CONVENTION.md](.github/COMMIT_CONVENTION.md).

## 📄 License

[MIT](./LICENSE). SchedFlow is built on the open-source [express-next-auth-kit](https://github.com/Tobikun11-Arch/express-next-auth-kit) starter, also MIT licensed.
