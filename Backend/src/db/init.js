const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../db');

async function runSchema() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

// makes sure there is always a professor account to log in with
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'professor@joineazy.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Professor@123';
  const name = process.env.ADMIN_NAME || 'Professor';

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length) return;

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
    [name, email, hash]
  );
  console.log(`Created admin account ${email}`);
}

async function initDb() {
  // the db container can take a few seconds to accept connections
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      await runSchema();
      await ensureAdmin();
      return;
    } catch (err) {
      if (attempt === 10) throw err;
      console.log(`Database not ready (try ${attempt}), retrying...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

module.exports = initDb;
