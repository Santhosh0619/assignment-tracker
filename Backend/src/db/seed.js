// demo data: npm run seed  (safe to run again, it skips courses that already exist)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const initDb = require('./init');

const DAY = 864e5;
const when = (days) => new Date(Date.now() + days * DAY).toISOString();

async function user(name, email, password, role = 'student') {
  const found = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (found.rows[0]) return found.rows[0].id;
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    [name, email, hash, role]
  );
  const id = rows[0].id;
  if (role === 'student') {
    await pool.query('UPDATE users SET student_code = $1 WHERE id = $2', [
      'STU' + String(id).padStart(4, '0'),
      id,
    ]);
  }
  return id;
}

async function course(code, title, description, professorId) {
  const found = await pool.query('SELECT id FROM courses WHERE code = $1', [code]);
  if (found.rows[0]) return null;
  const { rows } = await pool.query(
    'INSERT INTO courses (code, title, description, professor_id) VALUES ($1,$2,$3,$4) RETURNING id',
    [code, title, description, professorId]
  );
  return rows[0].id;
}

async function group(courseId, name, leaderId, memberIds) {
  const { rows } = await pool.query(
    'INSERT INTO groups (course_id, name, leader_id) VALUES ($1,$2,$3) RETURNING id',
    [courseId, name, leaderId]
  );
  for (const uid of [leaderId, ...memberIds]) {
    await pool.query('INSERT INTO group_members (group_id, user_id, course_id) VALUES ($1,$2,$3)', [
      rows[0].id, uid, courseId,
    ]);
  }
  return rows[0].id;
}

async function assignment(courseId, profId, title, description, days, type, link) {
  const { rows } = await pool.query(
    `INSERT INTO assignments (course_id, title, description, due_date, submission_type, onedrive_link, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [courseId, title, description, when(days), type, link, profId]
  );
  return rows[0].id;
}

async function main() {
  await initDb();
  const prof = (await pool.query(`SELECT id FROM users WHERE role = 'professor' ORDER BY id LIMIT 1`)).rows[0].id;
  await pool.query(`UPDATE users SET name = 'Dr. Ramanathan' WHERE id = $1 AND name = 'Professor'`, [prof]);

  const pw = 'Student@123';
  const sanjay = await user('Sanjay R', 'sanjay@student.com', pw);
  const meena = await user('Meena S', 'meena@student.com', pw);
  const karthik = await user('Karthik M', 'karthik@student.com', pw);
  const divya = await user('Divya L', 'divya@student.com', pw);
  const arun = await user('Arun P', 'arun@student.com', pw);
  const priya = await user('Priya V', 'priya@student.com', pw);

  const dbms = await course('CS201', 'Database Management Systems',
    'Relational modelling, SQL, normalisation and transactions.', prof);
  const web = await course('CS305', 'Web Technologies',
    'Building full stack web apps with React, Node and PostgreSQL.', prof);
  const cloud = await course('CS410', 'Cloud Computing',
    'Containers, deployment pipelines and cloud platforms.', prof);

  if (dbms) {
    for (const u of [sanjay, meena, karthik, divya, arun, priya]) {
      await pool.query('INSERT INTO enrollments (course_id, user_id) VALUES ($1,$2)', [dbms, u]);
    }
    const phoenix = await group(dbms, 'Team Phoenix', sanjay, [divya]);
    await group(dbms, 'Code Ninjas', meena, [karthik]);
    const er = await assignment(dbms, prof, 'ER Diagram Report',
      'Draw the ER diagram for a library system and explain the normalisation steps. Upload a PDF to OneDrive.',
      5, 'group', 'https://onedrive.live.com/er-diagram-report');
    const sql = await assignment(dbms, prof, 'SQL Practice Sheet',
      'Solve the 15 queries on joins and aggregates. Each student submits their own file.',
      3, 'individual', 'https://onedrive.live.com/sql-practice');
    await pool.query('INSERT INTO submissions (assignment_id, user_id, group_id) VALUES ($1,$2,$3)', [er, sanjay, phoenix]);
    for (const u of [sanjay, meena, arun]) {
      await pool.query('INSERT INTO submissions (assignment_id, user_id) VALUES ($1,$2)', [sql, u]);
    }
  }
  if (web) {
    for (const u of [sanjay, meena, karthik, divya]) {
      await pool.query('INSERT INTO enrollments (course_id, user_id) VALUES ($1,$2)', [web, u]);
    }
    await assignment(web, prof, 'Portfolio Website',
      'Build a responsive personal portfolio with React and Tailwind and share the zipped source.',
      8, 'individual', 'https://onedrive.live.com/portfolio-site');
  }
  if (cloud) {
    for (const u of [karthik, arun, priya]) {
      await pool.query('INSERT INTO enrollments (course_id, user_id) VALUES ($1,$2)', [cloud, u]);
    }
    await assignment(cloud, prof, 'Dockerise a Node App',
      'Write a Dockerfile and compose file for the sample app and upload a short report.',
      11, 'individual', 'https://onedrive.live.com/dockerise-app');
  }
  console.log('Demo data ready');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
