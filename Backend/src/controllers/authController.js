const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const HttpError = require('../utils/httpError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    studentCode: u.student_code,
    // the frontend sends people to the right home page based on this
    redirectTo: u.role === 'professor' ? '/professor' : '/student',
  };
}

async function register(req, res) {
  const { name, email, password } = req.body;
  if (!name || !name.trim()) throw new HttpError(400, 'Name is required');
  if (!email || !EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email');
  if (!password || password.length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters');
  }

  const cleanEmail = email.trim().toLowerCase();
  const exists = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
  if (exists.rows.length) throw new HttpError(409, 'This email is already registered');

  const hash = await bcrypt.hash(password, 10);
  const inserted = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'student') RETURNING id`,
    [name.trim(), cleanEmail, hash]
  );

  // student id looks like STU0007, handy for adding people to a group
  const id = inserted.rows[0].id;
  const code = 'STU' + String(id).padStart(4, '0');
  const { rows } = await pool.query(
    'UPDATE users SET student_code = $1 WHERE id = $2 RETURNING *',
    [code, id]
  );

  res.status(201).json({ token: makeToken(rows[0]), user: publicUser(rows[0]) });
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [
    email.trim().toLowerCase(),
  ]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Wrong email or password');

  res.json({ token: makeToken(user), user: publicUser(user) });
}

async function me(req, res) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'Account not found');
  res.json({ user: publicUser(rows[0]) });
}

module.exports = { register, login, me };
