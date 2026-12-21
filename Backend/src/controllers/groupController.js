const pool = require('../db');
const HttpError = require('../utils/httpError');

async function getGroupWithMembers(groupId) {
  const group = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!group.rows[0]) return null;
  const members = await pool.query(
    `SELECT u.id, u.name, u.email, u.student_code AS "studentCode"
     FROM group_members gm JOIN users u ON u.id = gm.user_id
     WHERE gm.group_id = $1 ORDER BY gm.joined_at`,
    [groupId]
  );
  const g = group.rows[0];
  return {
    id: g.id,
    name: g.name,
    createdBy: g.created_by,
    members: members.rows,
  };
}

async function myGroupId(userId) {
  const { rows } = await pool.query('SELECT group_id FROM group_members WHERE user_id = $1', [
    userId,
  ]);
  return rows[0] ? rows[0].group_id : null;
}

async function createGroup(req, res) {
  const name = (req.body.name || '').trim();
  if (!name) throw new HttpError(400, 'Group name is required');
  if (await myGroupId(req.user.id)) {
    throw new HttpError(409, 'You are already in a group');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const g = await client.query(
      'INSERT INTO groups (name, created_by) VALUES ($1, $2) RETURNING id',
      [name, req.user.id]
    );
    await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [
      g.rows[0].id,
      req.user.id,
    ]);
    await client.query('COMMIT');
    res.status(201).json({ group: await getGroupWithMembers(g.rows[0].id) });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getMyGroup(req, res) {
  const id = await myGroupId(req.user.id);
  res.json({ group: id ? await getGroupWithMembers(id) : null });
}

async function addMember(req, res) {
  const groupId = Number(req.params.id);
  const identifier = (req.body.identifier || '').trim();
  if (!identifier) throw new HttpError(400, 'Enter a student email or ID');

  const group = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!group.rows[0]) throw new HttpError(404, 'Group not found');
  if (group.rows[0].created_by !== req.user.id) {
    throw new HttpError(403, 'Only the group creator can add members');
  }

  const found = await pool.query(
    `SELECT id, role FROM users WHERE lower(email) = lower($1) OR upper(student_code) = upper($1)`,
    [identifier]
  );
  const student = found.rows[0];
  if (!student || student.role !== 'student') throw new HttpError(404, 'No student found with that email or ID');

  if (await myGroupId(student.id)) {
    throw new HttpError(409, 'That student is already in a group');
  }

  await pool.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [
    groupId,
    student.id,
  ]);
  res.status(201).json({ group: await getGroupWithMembers(groupId) });
}

async function removeMember(req, res) {
  const groupId = Number(req.params.id);
  const userId = Number(req.params.userId);

  const group = await pool.query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!group.rows[0]) throw new HttpError(404, 'Group not found');

  const isCreator = group.rows[0].created_by === req.user.id;
  if (!isCreator && userId !== req.user.id) {
    throw new HttpError(403, 'You can only remove yourself');
  }
  if (userId === group.rows[0].created_by) {
    throw new HttpError(400, 'The creator cannot leave their own group');
  }

  // their confirmations for this group go away with them
  await pool.query('DELETE FROM submissions WHERE user_id = $1 AND group_id = $2', [userId, groupId]);
  await pool.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
  res.json({ group: await getGroupWithMembers(groupId) });
}

module.exports = { createGroup, getMyGroup, addMember, removeMember, myGroupId };
