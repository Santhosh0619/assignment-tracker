const pool = require('../db');
const HttpError = require('../utils/httpError');
const { STATUS_CTE, statusOf } = require('../utils/status');
const { loadCourseFor } = require('./courseController');

function readBody(body) {
  const title = (body.title || '').trim();
  const description = (body.description || '').trim();
  const onedriveLink = (body.onedriveLink || '').trim();
  const submissionType = body.submissionType === 'group' ? 'group' : 'individual';
  const due = new Date(body.dueDate);

  if (title.length < 3) throw new HttpError(400, 'Title should be at least 3 characters');
  if (!body.dueDate || isNaN(due.getTime())) throw new HttpError(400, 'Enter a valid due date');
  if (!/^https?:\/\/\S+$/i.test(onedriveLink)) {
    throw new HttpError(400, 'Enter a valid OneDrive link (starting with http or https)');
  }
  return { title, description, onedriveLink, submissionType, dueDate: due.toISOString() };
}

function shape(a) {
  return {
    id: a.id,
    courseId: a.course_id,
    title: a.title,
    description: a.description,
    dueDate: a.due_date,
    submissionType: a.submission_type,
    onedriveLink: a.onedrive_link,
  };
}

// the assignment, only if the professor owns its course
async function ownedAssignment(id, professorId) {
  const { rows } = await pool.query(
    `SELECT a.* FROM assignments a JOIN courses c ON c.id = a.course_id
     WHERE a.id = $1 AND c.professor_id = $2`,
    [id, professorId]
  );
  if (!rows[0]) throw new HttpError(404, 'Assignment not found');
  return rows[0];
}

async function createAssignment(req, res) {
  const courseId = Number(req.params.id);
  await loadCourseFor(req.user, courseId);
  const d = readBody(req.body);
  const { rows } = await pool.query(
    `INSERT INTO assignments (course_id, title, description, due_date, submission_type, onedrive_link, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [courseId, d.title, d.description, d.dueDate, d.submissionType, d.onedriveLink, req.user.id]
  );
  res.status(201).json({ assignment: shape(rows[0]) });
}

async function updateAssignment(req, res) {
  const id = Number(req.params.id);
  await ownedAssignment(id, req.user.id);
  const d = readBody(req.body);
  const { rows } = await pool.query(
    `UPDATE assignments SET title=$1, description=$2, due_date=$3, submission_type=$4, onedrive_link=$5
     WHERE id=$6 RETURNING *`,
    [d.title, d.description, d.dueDate, d.submissionType, d.onedriveLink, id]
  );
  res.json({ assignment: shape(rows[0]) });
}

async function deleteAssignment(req, res) {
  await ownedAssignment(Number(req.params.id), req.user.id);
  await pool.query('DELETE FROM assignments WHERE id = $1', [req.params.id]);
  res.json({ message: 'Assignment deleted' });
}

// what one student sees for their course's assignments (or for a single assignment)
async function studentView(userId, where, params) {
  const { rows } = await pool.query(
    `SELECT a.*, gm.group_id, g.name AS group_name, g.leader_id,
            s.id AS sid, s.acknowledged_at, u.name AS acknowledged_by
     FROM assignments a
     JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = $1
     LEFT JOIN group_members gm ON gm.course_id = a.course_id AND gm.user_id = $1
     LEFT JOIN groups g ON g.id = gm.group_id
     LEFT JOIN submissions s ON s.assignment_id = a.id AND (
       (a.submission_type = 'individual' AND s.group_id IS NULL AND s.user_id = $1)
       OR (a.submission_type = 'group' AND s.group_id = gm.group_id))
     LEFT JOIN users u ON u.id = s.user_id
     ${where} ORDER BY a.due_date`,
    [userId, ...params]
  );
  return rows.map((r) => {
    const isGroup = r.submission_type === 'group';
    const isLeader = r.leader_id === userId;
    const done = !!r.sid;
    return {
      ...shape(r),
      status: statusOf(done, r.due_date),
      acknowledgedAt: r.acknowledged_at,
      acknowledgedBy: r.acknowledged_by,
      group: r.group_id ? { id: r.group_id, name: r.group_name, isLeader } : null,
      // students can acknowledge their own individual work, but only the leader acts for a group
      canAcknowledge: !done && (!isGroup || (!!r.group_id && isLeader)),
      blockedReason: done
        ? null
        : isGroup && !r.group_id
        ? 'Create or join a group in this course first'
        : isGroup && !isLeader
        ? 'Only your group leader can acknowledge this one'
        : null,
    };
  });
}

async function listForCourse(req, res) {
  const courseId = Number(req.params.id);
  const course = await loadCourseFor(req.user, courseId);

  if (req.user.role === 'student') {
    const list = await studentView(req.user.id, 'WHERE a.course_id = $2', [courseId]);
    return res.json({ assignments: list });
  }

  const { rows } = await pool.query(
    `WITH ${STATUS_CTE}
     SELECT a.*, COUNT(st.user_id)::int AS total,
            COUNT(st.user_id) FILTER (WHERE st.done)::int AS done
     FROM assignments a LEFT JOIN st ON st.assignment_id = a.id
     WHERE a.course_id = $1 GROUP BY a.id ORDER BY a.due_date`,
    [course.id]
  );
  res.json({
    assignments: rows.map((r) => ({
      ...shape(r),
      total: r.total,
      done: r.done,
      overdue: new Date(r.due_date) < new Date() ? r.total - r.done : 0,
    })),
  });
}

async function getAssignment(req, res) {
  const id = Number(req.params.id);
  const base = await pool.query('SELECT * FROM assignments WHERE id = $1', [id]);
  if (!base.rows[0]) throw new HttpError(404, 'Assignment not found');
  const course = await loadCourseFor(req.user, base.rows[0].course_id);

  if (req.user.role === 'professor') {
    return res.json({ assignment: shape(base.rows[0]), course: { id: course.id, code: course.code, title: course.title } });
  }

  const [a] = await studentView(req.user.id, 'WHERE a.id = $2', [id]);
  let members = [];
  if (a.group) {
    const m = await pool.query(
      `SELECT u.id, u.name, (g.leader_id = u.id) AS leader
       FROM group_members gm JOIN users u ON u.id = gm.user_id JOIN groups g ON g.id = gm.group_id
       WHERE gm.group_id = $1 ORDER BY leader DESC, u.name`,
      [a.group.id]
    );
    members = m.rows;
  }
  res.json({
    assignment: { ...a, members },
    course: { id: course.id, code: course.code, title: course.title },
  });
}

// the student side of the two step confirm. group work: the leader acknowledges for everyone.
async function acknowledge(req, res) {
  const id = Number(req.params.id);
  if (req.body.acknowledged !== true) {
    throw new HttpError(400, 'Please confirm that you have submitted');
  }
  const base = await pool.query('SELECT * FROM assignments WHERE id = $1', [id]);
  if (!base.rows[0]) throw new HttpError(404, 'Assignment not found');
  const a = base.rows[0];
  await loadCourseFor(req.user, a.course_id);

  if (a.submission_type === 'individual') {
    const r = await pool.query(
      `INSERT INTO submissions (assignment_id, user_id) VALUES ($1,$2)
       ON CONFLICT DO NOTHING RETURNING acknowledged_at`,
      [id, req.user.id]
    );
    if (!r.rows[0]) throw new HttpError(409, 'You have already acknowledged this assignment');
    return res.status(201).json({ acknowledgedAt: r.rows[0].acknowledged_at });
  }

  const gm = await pool.query(
    `SELECT g.id, g.leader_id FROM group_members m JOIN groups g ON g.id = m.group_id
     WHERE m.course_id = $1 AND m.user_id = $2`,
    [a.course_id, req.user.id]
  );
  if (!gm.rows[0]) throw new HttpError(400, 'Create or join a group in this course first');
  if (gm.rows[0].leader_id !== req.user.id) {
    throw new HttpError(403, 'Only the group leader can acknowledge a group assignment');
  }
  const r = await pool.query(
    `INSERT INTO submissions (assignment_id, user_id, group_id) VALUES ($1,$2,$3)
     ON CONFLICT DO NOTHING RETURNING acknowledged_at`,
    [id, req.user.id, gm.rows[0].id]
  );
  if (!r.rows[0]) throw new HttpError(409, 'Your group has already acknowledged this assignment');
  res.status(201).json({ acknowledgedAt: r.rows[0].acknowledged_at });
}

// professor: every enrolled student with their status, optionally filtered
async function submissions(req, res) {
  const id = Number(req.params.id);
  const a = await ownedAssignment(id, req.user.id);
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.student_code, g.name AS group_name,
            (g.leader_id = u.id) AS is_leader,
            s.id AS sid, s.acknowledged_at, au.name AS acknowledged_by
     FROM enrollments e
     JOIN users u ON u.id = e.user_id
     LEFT JOIN group_members gm ON gm.course_id = e.course_id AND gm.user_id = e.user_id
     LEFT JOIN groups g ON g.id = gm.group_id
     LEFT JOIN submissions s ON s.assignment_id = $1 AND (
       ($2::text = 'individual' AND s.group_id IS NULL AND s.user_id = e.user_id)
       OR ($2::text = 'group' AND s.group_id = gm.group_id))
     LEFT JOIN users au ON au.id = s.user_id
     WHERE e.course_id = $3 ORDER BY u.name`,
    [id, a.submission_type, a.course_id]
  );

  const all = rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    studentCode: r.student_code,
    groupName: r.group_name,
    isLeader: !!r.is_leader,
    status: statusOf(!!r.sid, a.due_date),
    acknowledgedAt: r.acknowledged_at,
    acknowledgedBy: r.acknowledged_by,
  }));
  const counts = { all: all.length, acknowledged: 0, pending: 0, overdue: 0 };
  all.forEach((r) => counts[r.status]++);

  const wanted = req.query.status;
  const list = ['acknowledged', 'pending', 'overdue'].includes(wanted)
    ? all.filter((r) => r.status === wanted)
    : all;
  res.json({ assignment: shape(a), counts, submissions: list });
}

module.exports = {
  createAssignment,
  updateAssignment,
  deleteAssignment,
  listForCourse,
  getAssignment,
  acknowledge,
  submissions,
};
