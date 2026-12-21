# Assignment Tracker

A small web app where students form their own groups and confirm assignment submissions, and professors post assignments and watch how each group is doing.

I built it for the Joineazy full stack task. The flow is simple: the professor posts an assignment with a OneDrive link, students upload their work there, then come back here and confirm they did it. The professor sees who confirmed and who didn't.

- Live app: https://assignment-tracker-lovat-six.vercel.app
- Demo video: _add the video link here_

## What it does

**Students**
- Sign up and log in
- Create one group and add people by email or student ID (like `STU0007`)
- See the assignments meant for their group and open the OneDrive link
- Confirm a submission in two steps ("Yes, I have submitted", then a final confirm)
- See progress bars for their group on every assignment

**Professor (admin)**
- Create, edit, delete and view assignments (title, description, due date, OneDrive link)
- Assign to every student or only to picked groups
- See confirmations group by group and student by student
- Dashboard with totals, an overall completion circle and bars for each assignment and each group

## Tech

- Frontend: React (Vite), Tailwind CSS, React Router
- Backend: Node.js, Express 5, PostgreSQL (`pg`, plain SQL)
- Auth: JWT, passwords hashed with bcrypt
- Docker and docker compose for running everything locally

## Folder layout

```
Backend/
  src/
    controllers/   request handling and the sql
    routes/        url -> controller, plus which role can call it
    middleware/    jwt check, role check, error handler
    db/            schema.sql and the startup init
    utils/
  tests/api-flow.js
Frontend/
  src/
    pages/         one file per screen
    components/    cards, modal, charts, navbar
    context/       auth state
    api/           fetch wrapper
docker-compose.yml
render.yaml
```

## Running it

### With Docker (easiest)

```bash
cp .env.example .env
docker compose up --build
```

Then open http://localhost:8080. The API is also on http://localhost:5000/api.

The database tables are created automatically when the backend starts, and a professor account is created if it doesn't exist.

Default professor login (change it in `.env` before deploying):

```
email:    professor@joineazy.com
password: Professor@123
```

Students sign up from the register page.

### Without Docker

You need Node 20+ and a PostgreSQL database.

```bash
# backend
cd Backend
npm install
# create Backend/.env with DATABASE_URL, JWT_SECRET (see ../.env.example)
npm run dev

# frontend, in another terminal
cd Frontend
npm install
npm run dev
```

The Vite dev server runs on http://localhost:5173 and forwards `/api` to port 5000.

### Tests

With the API running:

```bash
cd Backend
npm test
```

It's a script that goes through the whole flow (signup, groups, assignments, confirming, tracking, permissions) and checks the responses. 29 checks at the moment.

## API

All routes start with `/api`. Everything except register, login and health needs the header `Authorization: Bearer <token>`.

| Method | Route | Who | What |
| --- | --- | --- | --- |
| GET | `/health` | anyone | checks the server and database |
| POST | `/auth/register` | anyone | create a student account |
| POST | `/auth/login` | anyone | returns a token and the user |
| GET | `/auth/me` | logged in | current user |
| POST | `/groups` | student | create a group (the creator becomes the first member) |
| GET | `/groups/mine` | student | my group and its members, or `null` |
| POST | `/groups/:id/members` | group creator | add a member, body `{ "identifier": "email or STU0007" }` |
| DELETE | `/groups/:id/members/:userId` | creator, or the member themselves | remove a member |
| GET | `/assignments/mine` | student | assignments for my group with my status and group progress |
| POST | `/assignments/:id/confirm` | student | confirm submission, body `{ "confirmed": true }` |
| GET | `/assignments` | admin | all assignments with confirmed counts |
| POST | `/assignments` | admin | create |
| GET | `/assignments/:id` | admin | one assignment |
| PUT | `/assignments/:id` | admin | edit |
| DELETE | `/assignments/:id` | admin | delete |
| GET | `/assignments/:id/tracking` | admin | confirmations grouped by group, then student |
| GET | `/admin/groups` | admin | list of groups (used for the picker) |
| GET | `/admin/analytics` | admin | totals, completion rate, per assignment and per group numbers |

Create/edit body:

```json
{
  "title": "Database report",
  "description": "optional",
  "dueDate": "2026-12-30T10:00:00.000Z",
  "onedriveLink": "https://onedrive.live.com/...",
  "assignToAll": false,
  "groupIds": [1, 2]
}
```

Errors come back as `{ "message": "..." }` with a sensible status code (400, 401, 403, 404, 409).

## Database

```mermaid
erDiagram
  users ||--o{ groups : creates
  users ||--o| group_members : "belongs to one group"
  groups ||--o{ group_members : has
  users ||--o{ assignments : posts
  assignments ||--o{ assignment_groups : "targets (when not for all)"
  groups ||--o{ assignment_groups : "is targeted by"
  assignments ||--o{ submissions : receives
  users ||--o{ submissions : confirms
  groups ||--o{ submissions : "belongs to"

  users {
    int id PK
    text student_code UK
    text name
    text email UK
    text password_hash
    text role "student or admin"
  }
  groups {
    int id PK
    text name
    int created_by FK
  }
  group_members {
    int id PK
    int group_id FK
    int user_id FK "unique"
  }
  assignments {
    int id PK
    text title
    text description
    timestamptz due_date
    text onedrive_link
    bool assign_to_all
    int created_by FK
  }
  assignment_groups {
    int assignment_id PK
    int group_id PK
  }
  submissions {
    int id PK
    int assignment_id FK
    int user_id FK
    int group_id FK
    timestamptz confirmed_at
  }
```

A few things about the schema:

- `group_members.user_id` is unique, so a student can only be in one group.
- `assignment_groups` is only filled when an assignment is for picked groups. If `assign_to_all` is true, the assignment applies to every group.
- `submissions` has one row per student per assignment (unique on both), so each person confirms for themselves. A group's progress is just confirmed members divided by total members.
- Deleting an assignment, group or user cascades to the rows that depend on it.

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>React + Tailwind] -->|"fetch /api + JWT"| N[Express API]
  N --> M[auth + role middleware]
  M --> C[controllers]
  C -->|SQL| P[(PostgreSQL)]
```

The React app keeps the token in `localStorage` and sends it with every request. On the server, the auth middleware checks the token and a second middleware checks the role, so a student calling an admin route gets a 403 even if they type the URL by hand. The frontend also hides admin pages from students, but that is only for convenience, the real check is on the API.

The "who needs to confirm what" question comes up in several places (admin list, tracking, analytics). I put that query in one shared SQL snippet, `utils/targets.js`, so all the numbers agree.

## Decisions I made

- **Plain SQL instead of an ORM.** The schema is small and I wanted to see exactly what runs. The schema file uses `IF NOT EXISTS`, so it can run on every startup without a migration tool. A real project with more tables would want proper migrations.
- **Each student confirms on their own.** I considered one confirmation per group, but then "student-wise tracking" would not mean anything. Per student also lets the group see who is still left.
- **Two-step confirm.** The popup does the "Yes, I have submitted" then "Confirm" part. The API also refuses the request unless `confirmed: true` is sent, so it can't happen by accident from a stray call. Confirmations can't be undone from the UI on purpose.
- **Group creator manages the group.** Only the creator adds or removes members. Members can't be pulled into a group without existing accounts, so people sign up first and then get added.
- **Professor account comes from env vars.** Nobody can sign up as admin from the UI. The account is created on first start from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- **Charts are plain divs and SVG.** No chart library, the dashboard only needs bars and one circle.
- **One nginx container for the frontend in Docker**, which also proxies `/api` to the backend, so there are no CORS issues locally.

## Deployment

- **Frontend:** Vercel, root directory `Frontend`. Set the environment variable `VITE_API_URL` to `https://<your-api>/api` before building. `vercel.json` sends all routes to `index.html` so refreshing on a page like `/dashboard` works.
- **Backend:** Render, described in `render.yaml` (free web service, root directory `Backend`). It asks for `DATABASE_URL` and `ADMIN_PASSWORD` when you create it. `JWT_SECRET` is generated for you and `DB_SSL` is set to true.
- **Database:** a free Neon Postgres project. I started with a Render database, but their free plan only allows one per account, so I moved it to Neon. The app creates its own tables on first start.
- The free Render service sleeps when idle, so the first request after a while can take around 30 seconds.

## Things I would add with more time

- Password reset and email invites instead of adding by email
- Letting a professor see overdue groups at a glance
- Pagination on the assignment and group lists
- Real migrations and automated tests that run in CI
