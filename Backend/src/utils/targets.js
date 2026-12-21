// every (assignment, group, student) combination that the professor expects a confirmation from.
// assignments for everyone target all groups, otherwise only the picked ones.
const TARGETS_CTE = `
  targets AS (
    SELECT a.id AS assignment_id, gm.group_id, gm.user_id
    FROM assignments a
    JOIN group_members gm ON (
      a.assign_to_all OR EXISTS (
        SELECT 1 FROM assignment_groups ag
        WHERE ag.assignment_id = a.id AND ag.group_id = gm.group_id
      )
    )
  )
`;

module.exports = { TARGETS_CTE };
