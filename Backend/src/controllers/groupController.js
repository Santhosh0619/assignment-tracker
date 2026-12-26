const pool = require('../db');
const HttpError = require('../utils/httpError');
const { loadCourseFor } = require('./courseController');

async function groupWithMembers(groupId, userId) {
  const g = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!g.rows[0]) return null;
  const m = await pool.query(
    `SELECT u.id, u.name, u.email, u.student_code AS "studentCode"
     FROM group_members gm JOIN users u ON u.id = gm.user_id
     WHERE gm.group_id = $1 ORDER BY (u.id = $2) DESC, gm.joined_at`,
    [groupId, g.rows[0].leader_id]
  );
  return {
    id: g.rows[0].id,
    courseId: g.rows[0].course_id,
    name: g.rows[0].name,
    leaderId: g.rows[0].leader_id,
    isLeader: g.rows[0].leader_id === userId,
    members: m.rows,
  };
}

async function getMyGroup(req, res) {
  const courseId = Number(req.params.id);
  await loadCourseFor(req.user, courseId);
  const { rows } = await pool.query(
    'SELECT group_id FROM group_members WHERE course_id = $1 AND user_id = $2',
    [courseId, req.user.id]
  );
  res.json({ group: rows[0] ? await groupWithMembers(rows[0].group_id, req.user.id) : null });
}

async function createGroup(req, res) {
  const courseId = Number(req.params.id);
  await loadCourseFor(req.user, courseId);
  const name = (req.body.name || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Group name should be at least 2 characters');

  const has = await pool.query('SELECT 1 FROM group_members WHERE course_id = $1 AND user_id = $2', [
    courseId,
    req.user.id,
  ]);
  if (has.rows[0]) throw new HttpError(409, 'You are already in a group for this course');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const g = await client.query(
      'INSERT INTO groups (course_id, name, leader_id) VALUES ($1,$2,$3) RETURNING id',
      [courseId, name, req.user.id]
    );
    await client.query('INSERT INTO group_members (group_id, user_id, course_id) VALUES ($1,$2,$3)', [
      g.rows[0].id,
      req.user.id,
      courseId,
    ]);
    await client.query('COMMIT');
    res.status(201).json({ group: await groupWithMembers(g.rows[0].id, req.user.id) });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function addMember(req, res) {
  const groupId = Number(req.params.id);
  const identifier = (req.body.identifier || '').trim();
  if (!identifier) throw new HttpError(400, 'Enter a student email or ID');

  const g = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!g.rows[0]) throw new HttpError(404, 'Group not found');
  if (g.rows[0].leader_id !== req.user.id) {
    throw new HttpError(403, 'Only the group leader can add members');
  }

  const found = await pool.query(
    `SELECT u.id FROM users u
     JOIN enrollments e ON e.user_id = u.id AND e.course_id = $2
     WHERE u.role = 'student' AND (lower(u.email) = lower($1) OR upper(u.student_code) = upper($1))`,
    [identifier, g.rows[0].course_id]
  );
  if (!found.rows[0]) {
    throw new HttpError(404, 'No student with that email or ID is enrolled in this course');
  }

  const taken = await pool.query('SELECT 1 FROM group_members WHERE course_id = $1 AND user_id = $2', [
    g.rows[0].course_id,
    found.rows[0].id,
  ]);
  if (taken.rows[0]) throw new HttpError(409, 'That student is already in a group for this course');

  await pool.query('INSERT INTO group_members (group_id, user_id, course_id) VALUES ($1,$2,$3)', [
    groupId,
    found.rows[0].id,
    g.rows[0].course_id,
  ]);
  res.status(201).json({ group: await groupWithMembers(groupId, req.user.id) });
}

async function removeMember(req, res) {
  const groupId = Number(req.params.id);
  const userId = Number(req.params.userId);
  const g = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!g.rows[0]) throw new HttpError(404, 'Group not found');

  const isLeader = g.rows[0].leader_id === req.user.id;
  if (!isLeader && userId !== req.user.id) throw new HttpError(403, 'You can only remove yourself');
  if (userId === g.rows[0].leader_id) throw new HttpError(400, 'The leader cannot leave their own group');

  await pool.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
  res.json({ group: await groupWithMembers(groupId, req.user.id) });
}

module.exports = { getMyGroup, createGroup, addMember, removeMember };
