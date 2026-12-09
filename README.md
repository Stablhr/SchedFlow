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

Managers often lose track of who is on their team, what each person is working on, and how projects are going. SchedFlow is a management-side tool: team leaders and managers sign in, see their team members, organize work on boards, and check reports on progress.

| Who | How they get in | What they can do |
| --- | --- | --- |
| **Admin** | Account created with the seed script | Opens the admin dashboard at `/admin/dashboard` |
| **Manager / team leader** | Signs up at `/sign-up` and verifies their email | Opens their dashboard at `/dashboard` to manage their team |

> **Status:** SchedFlow is in development. Sign-up, sign-in and account security work today. The management features below are planned.

## ✨ Features

**Available now**
- **Sign up with email verification:** new accounts confirm their email with a 6-digit code before they can sign in.
- **Sign in and stay signed in:** sessions use secure, HTTP-only cookies that refresh automatically.
- **Forgot and change password:** reset by emailed code, or change it from inside the account.
- **Separate admin and user areas:** each role is sent to its own dashboard, and protected pages redirect people who aren't allowed in.
- **Clear error messages:** server errors are turned into plain messages the user can act on.

**Planned**
- **Overview / Dashboard:** a summary of the team's work and progress at a glance.
- **Team:** see who is on the team and manage team members.
- **Boards:** organize the team's work into boards and track tasks.
- **Reports:** view reports on team and project progress.

## 🧰 Skills and technologies

| Area | What we used and why |
| --- | --- |
| **Frontend** | Next.js 16 (App Router) and React 19 for pages and routing; Tailwind CSS 4 and shadcn/ui for accessible, consistent components; TanStack Query 5 for loading and caching server data; Axios with interceptors that refresh the session automatically. |
| **Backend** | Express 4 REST API in TypeScript, with a layered structure (routes → controllers → services → repositories) so features stay easy to add. |
| **Database** | MongoDB with Mongoose 8. Users and admins share one base schema. |
| **Security** | bcrypt password hashing, JWT access and refresh tokens with rotation, CSRF protection, Helmet security headers, CORS allow-list, rate limiting and input sanitization. |
| **Validation** | Zod schemas check every request body before it reaches the business logic. |
| **Email** | Nodemailer with HTML templates for verification and password reset codes. |
| **Testing** | Jest and Supertest for API tests (refresh-token rotation). |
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
- The Overview, Team, Boards and Reports features are not built yet.
- Rate limiting can be turned off with `RATE_LIMIT_ENABLED=false` for local testing; keep it on in production.

## 🚀 Run it locally

**You need:** Node.js 18 or newer, a MongoDB database (local or Atlas), and SMTP email credentials (for example Gmail, Resend or Mailtrap).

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
   | `COOKIE_SECURE`, `COOKIE_SAMESITE` | `false` and `strict` locally |
   | `CORS_ORIGINS` | `http://localhost:3000` |
   | `APP_URL` | Frontend URL used in invite email links; `http://localhost:3000` locally |
   | `SEED_ADMIN_*` | Email, password and name for the first admin |
   | `RATE_LIMIT_ENABLED` | `false` while testing locally, `true` in production |

3. **Create the admin account** (safe to run again; it skips if the admin exists)

   ```bash
   npm run seed:admin
   ```

   Change the seeded password after the first sign-in.

4. **Start the backend:** runs at `http://localhost:5000`

   ```bash
   npm run dev
   ```

5. **Set up and start the frontend** in a second terminal: runs at `http://localhost:3000`

   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```

   The default `NEXT_PUBLIC_API_URL=http://localhost:5000/api` works for local development. Keep the `http://` or `https://` part, or every API call returns 404.

6. **Run the tests**

   ```bash
   cd backend
   npm test
   ```

### Scripts

| Where | Command | What it does |
| --- | --- | --- |
| backend | `npm run dev` | Start the API with hot reload |
| backend | `npm run build` / `npm start` | Compile TypeScript / run the compiled server |
| backend | `npm run seed:admin` | Create the admin account |
| backend | `npm run lint` / `npm test` | Lint / run Jest tests |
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
│   │   ├── (auth)/             # Sign in, sign up, verify email, forgot/reset password
│   │   ├── (user)/dashboard/   # Manager dashboard
│   │   └── (admin)/admin/      # Admin dashboard (admins only)
│   ├── components/ui/          # shadcn/ui components
│   └── lib/                    # API client, auth hooks, providers
├── backend/                    # Express API
│   ├── api/
│   │   ├── config/             # Database and environment config
│   │   ├── routes/             # URL routes
│   │   ├── controllers/        # Request handlers
│   │   ├── services/           # Business logic (auth, email)
│   │   ├── repositories/       # Database access
│   │   ├── models/             # Mongoose models
│   │   ├── dtos/               # Zod validation schemas
│   │   ├── middleware/         # Auth, rate limit, sanitize, errors
│   │   └── templates/          # Email templates
│   ├── scripts/seed-admin.ts   # Admin seed script
│   └── tests/                  # Jest + Supertest tests
└── docs/                       # Extra setup notes
```

### API routes

All routes start with `/api/auth`.

| Method | Endpoint | What it does |
| --- | --- | --- |
| `POST` | `/register` | Create an account |
| `POST` | `/verify` | Verify email with the code |
| `POST` | `/resend-verification` | Send a new verification code |
| `POST` | `/login` | Sign in (sets HTTP-only cookies) |
| `POST` | `/refresh` | Get a new access token |
| `POST` | `/logout` | Sign out and revoke the session |
| `GET` | `/me` | Get the signed-in user |
| `GET` | `/csrf` | Get a CSRF token |
| `PUT` | `/password` | Change password while signed in |
| `POST` | `/forgot-password` | Email a password reset code |
| `POST` | `/verify-reset-code` | Check a reset code |
| `POST` | `/resend-reset-code` | Send a new reset code |
| `POST` | `/reset-password` | Set a new password with the code |

### Deployment

The backend includes a `vercel.json` and can be deployed on its own. In production, set every backend variable in the hosting dashboard, with `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, `RATE_LIMIT_ENABLED=true` `CORS_ORIGINS` and `APP_URL` set to the frontend URL. Don't use `*` for `CORS_ORIGINS`; it doesn't work with cookies.

### Security notes

- Never commit `.env` files; only `.env.example` belongs in the repo.
- Change the seeded admin password after first sign-in.

### Commit convention

We use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `chore:` and others. See [.github/COMMIT_CONVENTION.md](.github/COMMIT_CONVENTION.md).

## 📄 License

[MIT](./LICENSE). SchedFlow is built on the open-source [express-next-auth-kit](https://github.com/Tobikun11-Arch/express-next-auth-kit) starter, also MIT licensed.
