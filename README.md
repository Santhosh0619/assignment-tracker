# Assignment Tracker

A web app for courses. Professors create courses and assignments, students enroll, work individually or in groups, and acknowledge their submissions. Professors then watch the numbers come in.

I built it for the Joineazy full stack task. Round 1 was the prototype (groups, assignments, confirmations). Round 2, which this repo now holds, reworks the UI and UX and restructures the backend and the database around **courses**.

- Live app: https://assignment-tracker-lovat-six.vercel.app
- Demo video: https://drive.google.com/file/d/1CxJc2tiA3amNJgOBiwF_ss3kQrdjouPb/view?usp=sharing

Demo logins (also used in the screenshots):

| Role | Email | Password |
| --- | --- | --- |
| Professor | professor@joineazy.com | Professor@123 |
| Student | sanjay@student.com | Student@123 |

The backend sleeps when idle (free hosting), so the very first request can take about 30 seconds.

## Screenshots

| | |
| --- | --- |
| ![login](docs/screenshots/01-login.png) Login | ![validation](docs/screenshots/02-login-validation.png) Inline validation |
| ![student dashboard](docs/screenshots/04-student-dashboard.png) Student dashboard, a grid of course cards | ![course](docs/screenshots/05-student-course.png) Course page with assignments and my group |
| ![group assignment](docs/screenshots/06-assignment-group-acknowledged.png) Group assignment, acknowledged by the leader | ![member](docs/screenshots/08-assignment-member-view.png) The same assignment as a member |
| ![confirm](docs/screenshots/09-two-step-confirm.png) Two step confirmation | ![individual](docs/screenshots/07-assignment-individual.png) Individual assignment |
| ![professor](docs/screenshots/10-professor-dashboard.png) Professor dashboard with analytics | ![manage](docs/screenshots/11-professor-course.png) Course management |
| ![new](docs/screenshots/12-new-assignment.png) Individual or group assignment form | ![filter](docs/screenshots/14-submissions-filtered.png) Submissions filtered by status |

Phone layout:

![mobile](docs/screenshots/15-mobile-dashboard.png)

## What it does

**Auth**
- Register (students) and log in, with inline validation, a show/hide password toggle, a password strength meter and a loader on the button
- Wrong passwords, duplicate emails and so on come back as readable messages
- JWT based. The login response includes a `redirectTo` (`/student` or `/professor`) and the frontend follows it, so each role lands on its own dashboard
- Professors cannot sign up from the UI, the account is created from environment variables

**Students**
- Dashboard with a grid of enrolled course cards (progress bar, overdue badge), numbers on top, and a "browse courses" section to enroll
- Click a course to see its assignments with status badges (acknowledged, pending, overdue), type badges (individual or group) and time left
- Assignment page: title, description, deadline, submission type, OneDrive link, and a status card
- Acknowledge in two steps. The check mark animates in when it succeeds
- Create a group per course and add classmates by email or student ID. The creator is the leader
- For **group assignments only the leader can acknowledge**. It then shows as acknowledged for every member, with a tick next to each name. Other members see a message saying why the button is missing

**Professors**
- Dashboard of the courses they teach: student count, assignments, acknowledged / pending / overdue numbers, a completion circle
- Create courses, then create, edit and delete assignments (individual or group)
- Students tab with each student's group
- Submissions page for every assignment, per student, with tabs to filter by status

## UI/UX choices and why

- **Course cards as the home screen.** The task is organised around courses, so students start from the course and go down to the assignment. It is the shortest path to what they came for.
- **One colour (indigo) plus traffic light statuses.** Green means acknowledged, amber pending, red overdue. People read those without a legend. Buttons and links stay indigo so they are never confused with a status.
- **Progress shown three ways, always the same meaning.** Course bars, assignment bars and the professor's circle all mean "acknowledged out of expected".
- **Animations only where something changes.** Cards fade up on load, bars grow from zero, the check mark draws itself when you acknowledge, modals pop in. Nothing loops, and `prefers-reduced-motion` turns it all off.
- **Skeleton loaders instead of blank pages**, and a spinner on every button that waits for the server, so nothing feels frozen.
- **Validate on blur, not on every key.** You are not told off before you finish typing, but errors show up as soon as you leave a field.
- **Acknowledging is two steps on purpose.** It cannot be undone, so the UI asks twice. The API also needs `acknowledged: true` in the body.
- **Say why a button is missing.** A member of a group sees "Only the group leader can acknowledge" instead of a silently disabled button.
- **Responsive grids.** One column on a phone, two on a tablet, three on desktop. The navbar collapses into a menu button.

## Tech

- Frontend: React 19 (Vite), Tailwind CSS 4, React Router
- Backend: Node.js, Express 5, PostgreSQL (`pg`, plain SQL)
- Auth: JWT, bcrypt
- Docker Compose for local setup

## Folder layout

```
Backend/
  src/
    controllers/   auth, courses, groups, assignments
    routes/        url -> controller, and which role may call it
    middleware/    jwt check, role check, error handler
    db/            schema.sql, startup init, seed script
    utils/status.js  the one query that decides acknowledged / pending / overdue
  tests/api-flow.js
Frontend/
  src/
    pages/         Login, Register, Student*, Professor* screens
    components/    CourseCard, GroupPanel, ProgressBar, AnimatedCheck, Modal, Toast...
    context/       auth state
    api/           fetch wrapper
docs/screenshots/
docker-compose.yml
render.yaml
```

### Component structure

```mermaid
flowchart TD
  App --> Navbar
  App --> Routes
  Routes --> AuthPage["Login / Register (AuthPage)"]
  Routes --> SD[StudentDashboard]
  Routes --> SC[StudentCourse]
  Routes --> SA[StudentAssignment]
  Routes --> PD[ProfessorDashboard]
  Routes --> PC[ProfessorCourse]
  Routes --> PA[ProfessorAssignment]
  SD --> CourseCard
  PD --> CourseCard
  PD --> DonutChart
  SC --> GroupPanel
  SA --> AnimatedCheck
  SA --> Modal
  PC --> Modal
  SD & PD & SC & SA & PC & PA --> ProgressBar
```

## Running it

### With Docker (easiest)

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080. The API is on http://localhost:5000/api. Tables are created on startup and the professor account is created if it is missing.

To load the demo data (courses, students, groups and a few acknowledgments):

```bash
docker compose exec backend npm run seed
```

### Without Docker

You need Node 20+ and PostgreSQL.

```bash
# backend
cd Backend
npm install
# create Backend/.env with DATABASE_URL, JWT_SECRET (see ../.env.example)
npm run dev
npm run seed     # optional demo data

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

It walks the whole flow (register, courses, enrolling, groups, individual and group acknowledgments, leader rule, the status filter, permissions) and checks every response. 45 checks.

## API

All routes start with `/api`. Everything except register, login and health needs `Authorization: Bearer <token>`.

| Method | Route | Who | What |
| --- | --- | --- | --- |
| GET | `/health` | anyone | server and database check |
| POST | `/auth/register` | anyone | create a student, returns token, user and `redirectTo` |
| POST | `/auth/login` | anyone | same response |
| GET | `/auth/me` | logged in | current user |
| GET | `/courses/mine` | logged in | my courses with numbers (professor: courses taught) |
| GET | `/courses/available` | student | courses I can still enroll in |
| POST | `/courses` | professor | create a course |
| GET | `/courses/:id` | owner or enrolled | one course |
| POST | `/courses/:id/enroll` | student | enroll |
| GET | `/courses/:id/students` | professor | enrolled students and their groups |
| GET | `/courses/:id/assignments` | owner or enrolled | assignments (students get their own status) |
| POST | `/courses/:id/assignments` | professor | create, with `submissionType` individual or group |
| GET | `/courses/:id/group` | student | my group in this course |
| POST | `/courses/:id/groups` | student | create a group, I become the leader |
| POST | `/groups/:id/members` | leader | add by `identifier` (email or STU code) |
| DELETE | `/groups/:id/members/:userId` | leader | remove a member |
| GET | `/assignments/:id` | owner or enrolled | detail, with group members for students |
| PUT / DELETE | `/assignments/:id` | professor | edit / delete |
| POST | `/assignments/:id/acknowledge` | student | body `{ "acknowledged": true }`. Group assignments: leader only |
| GET | `/assignments/:id/submissions?status=` | professor | per student status, `status` is `acknowledged`, `pending` or `overdue` |

Errors come back as `{ "message": "..." }` with a sensible status code (400, 401, 403, 404, 409).

## Database

```mermaid
erDiagram
  users ||--o{ courses : teaches
  courses ||--o{ enrollments : has
  users ||--o{ enrollments : "enrolls in"
  courses ||--o{ assignments : has
  courses ||--o{ groups : has
  users ||--o{ groups : leads
  groups ||--o{ group_members : has
  users ||--o{ group_members : "belongs to"
  assignments ||--o{ submissions : receives
  groups ||--o{ submissions : "group acknowledgments"
  users ||--o{ submissions : "individual acknowledgments"

  users {
    int id PK
    text student_code UK
    text name
    text email UK
    text password_hash
    text role "student or professor"
  }
  courses {
    int id PK
    text code UK
    text title
    int professor_id FK
  }
  enrollments {
    int course_id PK
    int user_id PK
  }
  groups {
    int id PK
    int course_id FK
    text name
    int leader_id FK
  }
  group_members {
    int group_id PK
    int user_id PK
    int course_id FK "unique with user_id"
  }
  assignments {
    int id PK
    int course_id FK
    text title
    timestamptz due_date
    text submission_type "individual or group"
    text onedrive_link
  }
  submissions {
    int id PK
    int assignment_id FK
    int user_id FK "student, or the leader for a group"
    int group_id FK "null for individual"
    timestamptz acknowledged_at
  }
```

Notes on the design:

- `group_members` has `UNIQUE (course_id, user_id)`, so a student is in at most one group per course (but can be in different groups in different courses).
- `submissions` is the acknowledgment record. For an individual assignment it holds one row per student (`group_id` is null). For a group assignment it holds **one row for the group**, written by the leader. Partial unique indexes stop duplicates in both cases.
- A student's status is worked out in one query (`utils/status.js`): look at their own row for individual work, at their group's row for group work. That is why one leader click shows up for every member and in the professor's table. Overdue is simply "no row and the deadline has passed".
- Deleting a course, assignment or group cascades to what depends on it.

If the old round 1 tables are found on startup (no `course_id` on assignments), they are dropped and rebuilt in the new layout. Users are kept.

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>React + Tailwind] -->|"fetch /api + JWT"| N[Express API]
  N --> M[auth + role middleware]
  M --> C[controllers]
  C -->|SQL| P[(PostgreSQL)]
```

The token lives in `localStorage` and goes with every request. The server checks the token and then the role, so a student calling a professor route gets a 403 even by typing the URL. The frontend also routes by role, but that is only for convenience.

## Decisions I made

- **Plain SQL instead of an ORM.** The schema is small and I wanted to see exactly what runs.
- **Group acknowledgments are one row.** In round 1 every student confirmed alone. Now the task says the leader acknowledges for the group, so storing one row per group keeps it impossible for members to disagree.
- **Groups belong to a course.** The same two friends may want different teams in different courses.
- **Professor account comes from env vars** (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). The role used to be called `admin`, it is `professor` now.
- **Charts are plain divs and SVG.** No chart library, only bars and one circle were needed.

## Deployment

- **Frontend:** Vercel, root directory `Frontend`, with `VITE_API_URL` set to the API url. `vercel.json` sends all routes to `index.html`.
- **Backend:** Render, described in `render.yaml` (root directory `Backend`).
- **Database:** free Neon Postgres. The app creates its own tables on first start.

## Things I would add with more time

- Password reset and email invites
- Let a professor change a group's leader
- Pagination on long lists
- Real migrations and tests running in CI
