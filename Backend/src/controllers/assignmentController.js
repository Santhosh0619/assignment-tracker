const pool = require('../db');
const HttpError = require('../utils/httpError');
const { TARGETS_CTE } = require('../utils/targets');
const { myGroupId } = require('./groupController');

function readAssignmentBody(body) {
  const title = (body.title || '').trim();
  const description = (body.description || '').trim();
  const onedriveLink = (body.onedriveLink || '').trim();
  const assignToAll = body.assignToAll !== false;
  const groupIds = Array.isArray(body.groupIds) ? body.groupIds.map(Number).filter(Boolean) : [];

  if (!title) throw new HttpError(400, 'Title is required');
  const due = new Date(body.dueDate);
  if (!body.dueDate || isNaN(due.getTime())) throw new HttpError(400, 'Enter a valid due date');
  if (!/^https?:\/\/\S+$/i.test(onedriveLink)) {
    throw new HttpError(400, 'Enter a valid OneDrive link (starting with http or https)');
  }
  if (!assignToAll && groupIds.length === 0) {
    throw new HttpError(400, 'Pick at least one group, or assign to everyone');
  }
  return { title, description, dueDate: due.toISOString(), onedriveLink, assignToAll, groupIds };
}

async function saveGroups(client, assignmentId, assignToAll, groupIds) {
  await client.query('DELETE FROM assignment_groups WHERE assignment_id = $1', [assignmentId]);
  if (assignToAll) return;
  for (const gid of groupIds) {
    await client.query(
      'INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [assignmentId, gid]
    );
  }
}

function shape(a) {
  return {
    id: a.id,
    title: a.title,
    description: a.description,
    dueDate: a.due_date,
    onedriveLink: a.onedrive_link,
    assignToAll: a.assign_to_all,
    createdAt: a.created_at,
  };
}

async function createAssignment(req, res) {
  const d = readAssignmentBody(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO assignments (title, description, due_date, onedrive_link, assign_to_all, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [d.title, d.description, d.dueDate, d.onedriveLink, d.assignToAll, req.user.id]
    );
    await saveGroups(client, rows[0].id, d.assignToAll, d.groupIds);
    await client.query('COMMIT');
    res.status(201).json({ assignment: { ...shape(rows[0]), groupIds: d.groupIds } });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function updateAssignment(req, res) {
  const id = Number(req.params.id);
  const d = readAssignmentBody(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE assignments SET title=$1, description=$2, due_date=$3, onedrive_link=$4, assign_to_all=$5
       WHERE id=$6 RETURNING *`,
      [d.title, d.description, d.dueDate, d.onedriveLink, d.assignToAll, id]
    );
    if (!rows[0]) throw new HttpError(404, 'Assignment not found');
    await saveGroups(client, id, d.assignToAll, d.groupIds);
    await client.query('COMMIT');
    res.json({ assignment: { ...shape(rows[0]), groupIds: d.groupIds } });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function deleteAssignment(req, res) {
  const { rowCount } = await pool.query('DELETE FROM assignments WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Assignment not found');
  res.json({ message: 'Assignment deleted' });
}

// admin list: every assignment with a quick completion count
async function listForAdmin(req, res) {
  const { rows } = await pool.query(`
    WITH ${TARGETS_CTE}
    SELECT a.*,
      COALESCE(t.total, 0)::int AS total,
      COALESCE(s.done, 0)::int AS done,
      COALESCE(t.group_count, 0)::int AS group_count,
      COALESCE(ids.group_ids, '{}') AS group_ids
    FROM assignments a
    LEFT JOIN (
      SELECT assignment_id, COUNT(*) AS total, COUNT(DISTINCT group_id) AS group_count
      FROM targets GROUP BY assignment_id
    ) t ON t.assignment_id = a.id
    LEFT JOIN (
      SELECT t.assignment_id, COUNT(*) AS done
      FROM targets t JOIN submissions s
        ON s.assignment_id = t.assignment_id AND s.user_id = t.user_id
      GROUP BY t.assignment_id
    ) s ON s.assignment_id = a.id
    LEFT JOIN (
      SELECT assignment_id, array_agg(group_id) AS group_ids
      FROM assignment_groups GROUP BY assignment_id
    ) ids ON ids.assignment_id = a.id
    ORDER BY a.due_date ASC
  `);
  res.json({
    assignments: rows.map((r) => ({
      ...shape(r),
      groupIds: r.group_ids,
      total: r.total,
      done: r.done,
      groupCount: r.group_count,
    })),
  });
}

// student list: only what applies to my group, with my status and my group's progress
async function listForStudent(req, res) {
  const groupId = await myGroupId(req.user.id);

  const { rows } = await pool.query(
    `SELECT a.* FROM assignments a
     WHERE a.assign_to_all
        OR EXISTS (SELECT 1 FROM assignment_groups ag
                   WHERE ag.assignment_id = a.id AND ag.group_id = $1)
     ORDER BY a.due_date ASC`,
    [groupId]
  );

  let members = [];
  let subs = [];
  if (groupId) {
    members = (
      await pool.query(
        `SELECT u.id, u.name FROM group_members gm JOIN users u ON u.id = gm.user_id
         WHERE gm.group_id = $1 ORDER BY gm.joined_at`,
        [groupId]
      )
    ).rows;
    subs = (
      await pool.query(
        `SELECT assignment_id, user_id, confirmed_at FROM submissions WHERE group_id = $1`,
        [groupId]
      )
    ).rows;
  }

  const assignments = rows.map((a) => {
    const mine = subs.find((s) => s.assignment_id === a.id && s.user_id === req.user.id);
    const memberStatus = members.map((m) => ({
      id: m.id,
      name: m.name,
      confirmed: subs.some((s) => s.assignment_id === a.id && s.user_id === m.id),
    }));
    return {
      ...shape(a),
      confirmed: !!mine,
      confirmedAt: mine ? mine.confirmed_at : null,
      members: memberStatus,
      confirmedCount: memberStatus.filter((m) => m.confirmed).length,
      totalMembers: memberStatus.length,
    };
  });

  res.json({ hasGroup: !!groupId, assignments });
}

async function getOne(req, res) {
  const { rows } = await pool.query('SELECT * FROM assignments WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Assignment not found');
  const g = await pool.query('SELECT group_id FROM assignment_groups WHERE assignment_id = $1', [
    rows[0].id,
  ]);
  res.json({ assignment: { ...shape(rows[0]), groupIds: g.rows.map((x) => x.group_id) } });
}

// second step of the two-step confirmation lives on the client,
// the api only accepts the request when confirmed:true is sent
async function confirmSubmission(req, res) {
  const assignmentId = Number(req.params.id);
  if (req.body.confirmed !== true) {
    throw new HttpError(400, 'Please confirm that you have submitted');
  }

  const groupId = await myGroupId(req.user.id);
  if (!groupId) throw new HttpError(400, 'Join or create a group before confirming');

  const { rows } = await pool.query(
    `SELECT a.id FROM assignments a
     WHERE a.id = $1 AND (a.assign_to_all OR EXISTS (
       SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = $2))`,
    [assignmentId, groupId]
  );
  if (!rows[0]) throw new HttpError(404, 'This assignment is not assigned to your group');

  const result = await pool.query(
    `INSERT INTO submissions (assignment_id, user_id, group_id) VALUES ($1, $2, $3)
     ON CONFLICT (assignment_id, user_id) DO NOTHING RETURNING confirmed_at`,
    [assignmentId, req.user.id, groupId]
  );
  if (!result.rows[0]) throw new HttpError(409, 'You already confirmed this assignment');
  res.status(201).json({ confirmedAt: result.rows[0].confirmed_at });
}

// group-wise and student-wise view for the professor
async function tracking(req, res) {
  const id = Number(req.params.id);
  const a = await pool.query('SELECT * FROM assignments WHERE id = $1', [id]);
  if (!a.rows[0]) throw new HttpError(404, 'Assignment not found');

  const { rows } = await pool.query(
    `WITH ${TARGETS_CTE}
     SELECT g.id AS group_id, g.name AS group_name,
            u.id AS user_id, u.name, u.email, u.student_code,
            s.confirmed_at
     FROM targets t
     JOIN groups g ON g.id = t.group_id
     JOIN users u ON u.id = t.user_id
     LEFT JOIN submissions s ON s.assignment_id = t.assignment_id AND s.user_id = t.user_id
     WHERE t.assignment_id = $1
     ORDER BY g.name, u.name`,
    [id]
  );

  const groups = {};
  for (const r of rows) {
    if (!groups[r.group_id]) {
      groups[r.group_id] = { id: r.group_id, name: r.group_name, members: [] };
    }
    groups[r.group_id].members.push({
      id: r.user_id,
      name: r.name,
      email: r.email,
      studentCode: r.student_code,
      confirmed: !!r.confirmed_at,
      confirmedAt: r.confirmed_at,
    });
  }
  const list = Object.values(groups).map((g) => ({
    ...g,
    total: g.members.length,
    done: g.members.filter((m) => m.confirmed).length,
  }));

  res.json({ assignment: shape(a.rows[0]), groups: list });
}

module.exports = {
  createAssignment,
  updateAssignment,
  deleteAssignment,
  listForAdmin,
  listForStudent,
  getOne,
  confirmSubmission,
  tracking,
};
