const pool = require('../db');
const { TARGETS_CTE } = require('../utils/targets');

async function listGroups(req, res) {
  const { rows } = await pool.query(`
    SELECT g.id, g.name, COUNT(gm.id)::int AS members
    FROM groups g LEFT JOIN group_members gm ON gm.group_id = g.id
    GROUP BY g.id ORDER BY g.name`);
  res.json({ groups: rows });
}

async function analytics(req, res) {
  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'student')::int AS total_students,
      (SELECT COUNT(*) FROM groups)::int AS total_groups,
      (SELECT COUNT(*) FROM assignments)::int AS total_assignments`);

  const perAssignment = await pool.query(`
    WITH ${TARGETS_CTE}
    SELECT a.id, a.title, a.due_date,
      COUNT(t.user_id)::int AS total,
      COUNT(s.id)::int AS done
    FROM assignments a
    LEFT JOIN targets t ON t.assignment_id = a.id
    LEFT JOIN submissions s ON s.assignment_id = t.assignment_id AND s.user_id = t.user_id
    GROUP BY a.id ORDER BY a.due_date`);

  const perGroup = await pool.query(`
    WITH ${TARGETS_CTE}
    SELECT g.id, g.name,
      COUNT(t.user_id)::int AS total,
      COUNT(s.id)::int AS done
    FROM groups g
    LEFT JOIN targets t ON t.group_id = g.id
    LEFT JOIN submissions s ON s.assignment_id = t.assignment_id AND s.user_id = t.user_id
    GROUP BY g.id ORDER BY g.name`);

  const totalAll = perAssignment.rows.reduce((n, r) => n + r.total, 0);
  const doneAll = perAssignment.rows.reduce((n, r) => n + r.done, 0);

  res.json({
    totalStudents: counts.rows[0].total_students,
    totalGroups: counts.rows[0].total_groups,
    totalAssignments: counts.rows[0].total_assignments,
    totalExpected: totalAll,
    totalConfirmed: doneAll,
    completionRate: totalAll ? Math.round((doneAll / totalAll) * 100) : 0,
    assignments: perAssignment.rows.map((r) => ({
      id: r.id,
      title: r.title,
      dueDate: r.due_date,
      total: r.total,
      done: r.done,
    })),
    groups: perGroup.rows,
  });
}

module.exports = { listGroups, analytics };
