const pool = require('../db');
const HttpError = require('../utils/httpError');
const { STATUS_CTE } = require('../utils/status');

function shapeCourse(c) {
  return {
    id: c.id,
    code: c.code,
    title: c.title,
    description: c.description,
    professorName: c.professor_name,
  };
}

// courses the logged in person teaches or is enrolled in, each with its numbers
async function listMine(req, res) {
  if (req.user.role === 'professor') {
    const { rows } = await pool.query(
      `WITH ${STATUS_CTE}
       SELECT c.*, u.name AS professor_name,
         (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id)::int AS students,
         (SELECT COUNT(*) FROM assignments WHERE course_id = c.id)::int AS assignments,
         COALESCE(x.total, 0)::int AS total,
         COALESCE(x.done, 0)::int AS done,
         COALESCE(x.overdue, 0)::int AS overdue
       FROM courses c
       JOIN users u ON u.id = c.professor_id
       LEFT JOIN (
         SELECT course_id, COUNT(*) AS total,
                COUNT(*) FILTER (WHERE done) AS done,
                COUNT(*) FILTER (WHERE NOT done AND due_date < now()) AS overdue
         FROM st GROUP BY course_id
       ) x ON x.course_id = c.id
       WHERE c.professor_id = $1 ORDER BY c.code`,
      [req.user.id]
    );
    return res.json({
      courses: rows.map((r) => ({
        ...shapeCourse(r),
        students: r.students,
        assignments: r.assignments,
        total: r.total,
        done: r.done,
        overdue: r.overdue,
        pending: r.total - r.done - r.overdue,
      })),
    });
  }

  const { rows } = await pool.query(
    `WITH ${STATUS_CTE}
     SELECT c.*, u.name AS professor_name,
       (SELECT COUNT(*) FROM assignments WHERE course_id = c.id)::int AS assignments,
       COUNT(st.assignment_id)::int AS total,
       COUNT(st.assignment_id) FILTER (WHERE st.done)::int AS done,
       COUNT(st.assignment_id) FILTER (WHERE NOT st.done AND st.due_date < now())::int AS overdue
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN users u ON u.id = c.professor_id
     LEFT JOIN st ON st.course_id = c.id AND st.user_id = e.user_id
     WHERE e.user_id = $1
     GROUP BY c.id, u.name ORDER BY c.code`,
    [req.user.id]
  );
  res.json({
    courses: rows.map((r) => ({
      ...shapeCourse(r),
      assignments: r.assignments,
      total: r.total,
      done: r.done,
      overdue: r.overdue,
      pending: r.total - r.done - r.overdue,
    })),
  });
}

async function listAvailable(req, res) {
  const { rows } = await pool.query(
    `SELECT c.*, u.name AS professor_name,
       (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id)::int AS students
     FROM courses c JOIN users u ON u.id = c.professor_id
     WHERE NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = $1)
     ORDER BY c.code`,
    [req.user.id]
  );
  res.json({ courses: rows.map((r) => ({ ...shapeCourse(r), students: r.students })) });
}

async function enroll(req, res) {
  const id = Number(req.params.id);
  const c = await pool.query('SELECT id FROM courses WHERE id = $1', [id]);
  if (!c.rows[0]) throw new HttpError(404, 'Course not found');
  const r = await pool.query(
    'INSERT INTO enrollments (course_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING course_id',
    [id, req.user.id]
  );
  if (!r.rows[0]) throw new HttpError(409, 'You are already enrolled in this course');
  res.status(201).json({ message: 'Enrolled' });
}

async function createCourse(req, res) {
  const code = (req.body.code || '').trim().toUpperCase();
  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim();
  if (!/^[A-Z0-9-]{3,12}$/.test(code)) {
    throw new HttpError(400, 'Course code should be 3 to 12 letters or numbers, like CS201');
  }
  if (!title) throw new HttpError(400, 'Course title is required');

  const exists = await pool.query('SELECT id FROM courses WHERE code = $1', [code]);
  if (exists.rows[0]) throw new HttpError(409, 'A course with this code already exists');

  const { rows } = await pool.query(
    'INSERT INTO courses (code, title, description, professor_id) VALUES ($1,$2,$3,$4) RETURNING id',
    [code, title, description, req.user.id]
  );
  res.status(201).json({ id: rows[0].id });
}

// shared by several controllers: loads the course and checks the person may see it
async function loadCourseFor(user, courseId) {
  const { rows } = await pool.query(
    `SELECT c.*, u.name AS professor_name FROM courses c
     JOIN users u ON u.id = c.professor_id WHERE c.id = $1`,
    [courseId]
  );
  const c = rows[0];
  if (!c) throw new HttpError(404, 'Course not found');

  if (user.role === 'professor') {
    if (c.professor_id !== user.id) throw new HttpError(403, 'This is not your course');
  } else {
    const e = await pool.query('SELECT 1 FROM enrollments WHERE course_id = $1 AND user_id = $2', [
      courseId,
      user.id,
    ]);
    if (!e.rows[0]) throw new HttpError(403, 'You are not enrolled in this course');
  }
  return c;
}

async function getCourse(req, res) {
  const c = await loadCourseFor(req.user, Number(req.params.id));
  const n = await pool.query('SELECT COUNT(*)::int AS n FROM enrollments WHERE course_id = $1', [c.id]);
  res.json({ course: { ...shapeCourse(c), students: n.rows[0].n } });
}

async function listStudents(req, res) {
  const c = await loadCourseFor(req.user, Number(req.params.id));
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.student_code, g.name AS group_name, g.leader_id
     FROM enrollments e JOIN users u ON u.id = e.user_id
     LEFT JOIN group_members gm ON gm.course_id = e.course_id AND gm.user_id = u.id
     LEFT JOIN groups g ON g.id = gm.group_id
     WHERE e.course_id = $1 ORDER BY u.name`,
    [c.id]
  );
  res.json({
    students: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      studentCode: r.student_code,
      groupName: r.group_name,
      isLeader: r.leader_id === r.id,
    })),
  });
}

module.exports = {
  listMine,
  listAvailable,
  enroll,
  createCourse,
  getCourse,
  listStudents,
  loadCourseFor,
};
