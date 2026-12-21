require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const initDb = require('./db/init');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ status: 'db down' });
  }
});

const port = process.env.PORT || 5000;

initDb()
  .then(() => app.listen(port, () => console.log(`API running on port ${port}`)))
  .catch((err) => {
    console.error('Could not start:', err.message);
    process.exit(1);
  });
