// end to end check of the api. start the server first, then:  node tests/api-flow.js
// (defaults to http://localhost:5000/api, override with API_URL)
const BASE = process.env.API_URL || 'http://localhost:5000/api';
const stamp = Date.now();
let passed = 0;

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

function check(name, cond) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
  console.log(`ok   ${name}`);
}

(async () => {
  const prof = await call('POST', '/auth/login', null, {
    email: process.env.ADMIN_EMAIL || 'professor@joineazy.com',
    password: process.env.ADMIN_PASSWORD || 'Professor@123',
  });
  check('professor logs in and is sent to /professor',
    prof.status === 200 && prof.data.user.role === 'professor' && prof.data.user.redirectTo === '/professor');
  const P = prof.data.token;

  const mk = async (n) => {
    const r = await call('POST', '/auth/register', null, {
      name: `Flow Student ${n}`, email: `flow${n}_${stamp}@test.com`, password: 'secret123',
    });
    check(`student ${n} registers and is sent to /student`, r.status === 201 && r.data.user.redirectTo === '/student');
    return r.data;
  };
  const s1 = await mk(1), s2 = await mk(2), s3 = await mk(3);

  check('duplicate email rejected', (await call('POST', '/auth/register', null, { name: 'x', email: `flow1_${stamp}@test.com`, password: 'secret123' })).status === 409);
  check('short password rejected', (await call('POST', '/auth/register', null, { name: 'x', email: 'a@b.co', password: '123' })).status === 400);
  check('wrong password rejected', (await call('POST', '/auth/login', null, { email: `flow1_${stamp}@test.com`, password: 'nope' })).status === 401);
  check('no token rejected', (await call('GET', '/courses/mine')).status === 401);

  check('student cannot create a course', (await call('POST', '/courses', s1.token, { code: 'ZZ100', title: 'x' })).status === 403);
  check('bad course code rejected', (await call('POST', '/courses', P, { code: '!', title: 'x' })).status === 400);
  const code = `T${String(stamp).slice(-6)}`;
  const c = await call('POST', '/courses', P, { code, title: 'Flow Test Course', description: 'test' });
  check('professor creates a course', c.status === 201);
  const cid = c.data.id;
  check('duplicate course code rejected', (await call('POST', '/courses', P, { code, title: 'again' })).status === 409);

  check('student sees course in available list',
    (await call('GET', '/courses/available', s1.token)).data.courses.some((x) => x.id === cid));
  check('not enrolled yet: cannot open course', (await call('GET', `/courses/${cid}`, s1.token)).status === 403);
  check('s1 enrolls', (await call('POST', `/courses/${cid}/enroll`, s1.token)).status === 201);
  check('s2 enrolls', (await call('POST', `/courses/${cid}/enroll`, s2.token)).status === 201);
  check('double enroll blocked', (await call('POST', `/courses/${cid}/enroll`, s1.token)).status === 409);
  check('enrolled course shows in my courses',
    (await call('GET', '/courses/mine', s1.token)).data.courses.some((x) => x.id === cid));

  const due = new Date(Date.now() + 4 * 864e5).toISOString();
  const past = new Date(Date.now() - 864e5).toISOString();
  const link = 'https://onedrive.live.com/test';
  check('student cannot create assignment', (await call('POST', `/courses/${cid}/assignments`, s1.token, {})).status === 403);
  check('bad link rejected', (await call('POST', `/courses/${cid}/assignments`, P, { title: 'abc', dueDate: due, onedriveLink: 'nope' })).status === 400);
  const ind = await call('POST', `/courses/${cid}/assignments`, P, { title: 'Individual work', description: 'solo', dueDate: due, submissionType: 'individual', onedriveLink: link });
  const grp = await call('POST', `/courses/${cid}/assignments`, P, { title: 'Group work', description: 'team', dueDate: due, submissionType: 'group', onedriveLink: link });
  const late = await call('POST', `/courses/${cid}/assignments`, P, { title: 'Old individual', description: '', dueDate: past, submissionType: 'individual', onedriveLink: link });
  check('professor creates 3 assignments', ind.status === 201 && grp.status === 201 && late.status === 201);
  const iid = ind.data.assignment.id, gid = grp.data.assignment.id, lid = late.data.assignment.id;
  check('professor edits an assignment',
    (await call('PUT', `/assignments/${iid}`, P, { title: 'Individual work v2', description: 'solo', dueDate: due, submissionType: 'individual', onedriveLink: link })).data.assignment.title === 'Individual work v2');

  // group rules
  check('no group yet: group acknowledge blocked', (await call('POST', `/assignments/${gid}/acknowledge`, s1.token, { acknowledged: true })).status === 400);
  const g = await call('POST', `/courses/${cid}/groups`, s1.token, { name: `Team ${stamp}` });
  check('s1 creates a group and becomes leader', g.status === 201 && g.data.group.isLeader === true);
  const groupId = g.data.group.id;
  check('second group in same course blocked', (await call('POST', `/courses/${cid}/groups`, s1.token, { name: 'again' })).status === 409);
  check('cannot add a student who is not enrolled', (await call('POST', `/groups/${groupId}/members`, s1.token, { identifier: `flow3_${stamp}@test.com` })).status === 404);
  const add = await call('POST', `/groups/${groupId}/members`, s1.token, { identifier: s2.user.studentCode });
  check('leader adds s2 by student id', add.status === 201 && add.data.group.members.length === 2);
  check('member cannot add people', (await call('POST', `/groups/${groupId}/members`, s2.token, { identifier: `flow3_${stamp}@test.com` })).status === 403);

  // acknowledgments
  const l2 = await call('GET', `/courses/${cid}/assignments`, s2.token);
  const g2 = l2.data.assignments.find((x) => x.id === gid);
  check('member sees group assignment as not allowed to acknowledge', g2.canAcknowledge === false && g2.blockedReason.includes('leader'));
  check('member cannot acknowledge for the group', (await call('POST', `/assignments/${gid}/acknowledge`, s2.token, { acknowledged: true })).status === 403);
  check('needs the acknowledged flag', (await call('POST', `/assignments/${gid}/acknowledge`, s1.token, {})).status === 400);
  check('leader acknowledges for the group', (await call('POST', `/assignments/${gid}/acknowledge`, s1.token, { acknowledged: true })).status === 201);
  check('double acknowledge blocked', (await call('POST', `/assignments/${gid}/acknowledge`, s1.token, { acknowledged: true })).status === 409);
  const d2 = await call('GET', `/assignments/${gid}`, s2.token);
  check('acknowledgment is reflected for the other member', d2.data.assignment.status === 'acknowledged' && d2.data.assignment.acknowledgedBy === 'Flow Student 1');
  check('individual acknowledge works', (await call('POST', `/assignments/${iid}/acknowledge`, s2.token, { acknowledged: true })).status === 201);
  const l1 = await call('GET', `/courses/${cid}/assignments`, s1.token);
  check('individual status is per student',
    l1.data.assignments.find((x) => x.id === iid).status === 'pending' &&
    l1.data.assignments.find((x) => x.id === lid).status === 'overdue');
  check('student outside the course cannot see it', (await call('GET', `/courses/${cid}/assignments`, s3.token)).status === 403);

  // professor side
  const sub = await call('GET', `/assignments/${gid}/submissions`, P);
  check('professor sees all enrolled students with counts', sub.data.submissions.length === 2 && sub.data.counts.acknowledged === 2);
  const f = await call('GET', `/assignments/${iid}/submissions?status=pending`, P);
  check('status filter works', f.data.submissions.length === 1 && f.data.submissions[0].name === 'Flow Student 1');
  const o = await call('GET', `/assignments/${lid}/submissions?status=overdue`, P);
  check('overdue filter works', o.data.submissions.length === 2);
  check('student cannot see submissions', (await call('GET', `/assignments/${gid}/submissions`, s1.token)).status === 403);
  const mine = await call('GET', '/courses/mine', P);
  const row = mine.data.courses.find((x) => x.id === cid);
  check('professor course analytics', row.students === 2 && row.assignments === 3 && row.total === 6 && row.done === 3 && row.overdue === 2);
  check('professor lists enrolled students', (await call('GET', `/courses/${cid}/students`, P)).data.students.length === 2);

  check('leader removes a member', (await call('DELETE', `/groups/${groupId}/members/${s2.user.id}`, s1.token)).status === 200);
  check('professor deletes an assignment', (await call('DELETE', `/assignments/${lid}`, P)).status === 200);

  console.log(`\nAll ${passed} checks passed`);
})();
