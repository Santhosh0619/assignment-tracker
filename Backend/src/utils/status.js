// one row for every (assignment, enrolled student) with a flag saying whether it has been acknowledged.
// individual assignments look for the student's own row, group assignments look for the row of the student's group.
const STATUS_CTE = `
  st AS (
    SELECT a.id AS assignment_id, a.course_id, a.due_date, e.user_id,
           (s.id IS NOT NULL) AS done
    FROM assignments a
    JOIN enrollments e ON e.course_id = a.course_id
    LEFT JOIN group_members gm ON gm.course_id = a.course_id AND gm.user_id = e.user_id
    LEFT JOIN submissions s ON s.assignment_id = a.id AND (
      (a.submission_type = 'individual' AND s.group_id IS NULL AND s.user_id = e.user_id)
      OR (a.submission_type = 'group' AND s.group_id = gm.group_id)
    )
  )
`;

function statusOf(done, dueDate) {
  if (done) return 'acknowledged';
  return new Date(dueDate).getTime() < Date.now() ? 'overdue' : 'pending';
}

module.exports = { STATUS_CTE, statusOf };
