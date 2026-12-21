// quick end to end check of the api. run the server first, then:
//   node tests/api-flow.js            (defaults to http://localhost:5000/api)
const BASE = process.env.API_URL || 'http://localhost:5000/api';
const stamp = Date.now();
let passed = 0;

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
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
  const admin = await call('POST', '/auth/login', null, {
    email: process.env.ADMIN_EMAIL || 'professor@joineazy.com',
    password: process.env.ADMIN_PASSWORD || 'Professor@123',
  });
  check('admin can log in', admin.status === 200 && admin.data.user.role === 'admin');
  const A = admin.data.token;

  const mk = async (n) => {
    const r = await call('POST', '/auth/register', null, {
      name: `Flow Student ${n}`,
      email: `flow${n}_${stamp}@test.com`,
      password: 'secret123',
    });
    check(`student ${n} registers`, r.status === 201);
    return r.data;
  };
  const s1 = await mk(1);
  const s2 = await mk(2);
  const s3 = await mk(3);

  const dup = await call('POST', '/auth/register', null, {
    name: 'x', email: `flow1_${stamp}@test.com`, password: 'secret123',
  });
  check('duplicate email is rejected', dup.status === 409);
  check('wrong password is rejected',
    (await call('POST', '/auth/login', null, { email: `flow1_${stamp}@test.com`, password: 'nope' })).status === 401);
  check('no token is rejected', (await call('GET', '/assignments/mine')).status === 401);

  const g = await call('POST', '/groups', s1.token, { name: `Team ${stamp}` });
  check('student creates group', g.status === 201);
  const gid = g.data.group.id;
  check('second group for same student blocked',
    (await call('POST', '/groups', s1.token, { name: 'again' })).status === 409);

  const addEmail = await call('POST', `/groups/${gid}/members`, s1.token, { identifier: `flow2_${stamp}@test.com` });
  check('add member by email', addEmail.status === 201 && addEmail.data.group.members.length === 2);
  check('non creator cannot add',
    (await call('POST', `/groups/${gid}/members`, s2.token, { identifier: s3.user.studentCode })).status === 403);
  check('unknown student gives 404',
    (await call('POST', `/groups/${gid}/members`, s1.token, { identifier: 'nobody@nowhere.com' })).status === 404);

  check('student cannot create assignment',
    (await call('POST', '/assignments', s1.token, {})).status === 403);
  check('bad link is rejected',
    (await call('POST', '/assignments', A, { title: 'x', dueDate: '2027-01-01', onedriveLink: 'nope' })).status === 400);

  const due = new Date(Date.now() + 5 * 864e5).toISOString();
  const all = await call('POST', '/assignments', A, {
    title: `All ${stamp}`, description: 'for everyone', dueDate: due,
    onedriveLink: 'https://onedrive.live.com/test', assignToAll: true,
  });
  check('admin creates assignment for all', all.status === 201);
  const only = await call('POST', '/assignments', A, {
    title: `Only ${stamp}`, description: 'one group', dueDate: due,
    onedriveLink: 'https://onedrive.live.com/test2', assignToAll: false, groupIds: [gid],
  });
  check('admin creates assignment for one group', only.status === 201);

  const edit = await call('PUT', `/assignments/${all.data.assignment.id}`, A, {
    title: `All ${stamp} edited`, description: 'changed', dueDate: due,
    onedriveLink: 'https://onedrive.live.com/test', assignToAll: true,
  });
  check('admin edits assignment', edit.status === 200 && edit.data.assignment.title.endsWith('edited'));

  const l1 = await call('GET', '/assignments/mine', s1.token);
  check('group member sees both assignments',
    l1.data.assignments.some((a) => a.id === only.data.assignment.id) &&
    l1.data.assignments.some((a) => a.id === all.data.assignment.id));
  const l3 = await call('GET', '/assignments/mine', s3.token);
  check('outsider does not see group-only assignment',
    !l3.data.assignments.some((a) => a.id === only.data.assignment.id));

  check('confirm needs the confirmed flag',
    (await call('POST', `/assignments/${only.data.assignment.id}/confirm`, s1.token, {})).status === 400);
  check('student confirms',
    (await call('POST', `/assignments/${only.data.assignment.id}/confirm`, s1.token, { confirmed: true })).status === 201);
  check('double confirm blocked',
    (await call('POST', `/assignments/${only.data.assignment.id}/confirm`, s1.token, { confirmed: true })).status === 409);
  check('outsider cannot confirm group-only assignment',
    (await call('POST', `/assignments/${only.data.assignment.id}/confirm`, s3.token, { confirmed: true })).status !== 201);

  const l1b = await call('GET', '/assignments/mine', s1.token);
  const mine = l1b.data.assignments.find((a) => a.id === only.data.assignment.id);
  check('progress shows 1 of 2', mine.confirmed && mine.confirmedCount === 1 && mine.totalMembers === 2);

  const tr = await call('GET', `/assignments/${only.data.assignment.id}/tracking`, A);
  const grp = tr.data.groups.find((x) => x.id === gid);
  check('admin tracking is group-wise and student-wise', grp && grp.done === 1 && grp.total === 2 && grp.members.length === 2);

  const an = await call('GET', '/admin/analytics', A);
  check('analytics returns numbers', an.status === 200 && an.data.totalConfirmed >= 1 && Array.isArray(an.data.groups) && typeof an.data.totalGroups === 'number');
  check('student cannot read analytics', (await call('GET', '/admin/analytics', s1.token)).status === 403);

  const rm = await call('DELETE', `/groups/${gid}/members/${s2.user.id}`, s1.token);
  check('creator removes a member', rm.status === 200 && rm.data.group.members.length === 1);

  check('admin deletes assignment', (await call('DELETE', `/assignments/${all.data.assignment.id}`, A)).status === 200);
  await call('DELETE', `/assignments/${only.data.assignment.id}`, A);

  console.log(`\nAll ${passed} checks passed`);
})();
