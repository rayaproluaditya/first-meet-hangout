require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    })
  : null;

async function initDb() {
  if (!pool) {
    console.log('ℹ️  No DATABASE_URL in .env yet — running with local browser fallback.');
    return;
  }
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS hangout_responses (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(60) NOT NULL,
        nickname_or_name VARCHAR(120),
        guest_email VARCHAR(180),
        excitement_pct INTEGER,
        selected_vibe TEXT,
        chosen_place_name TEXT,
        chosen_place_lat DOUBLE PRECISION,
        chosen_place_lng DOUBLE PRECISION,
        meet_date VARCHAR(30),
        meet_start_time VARCHAR(20),
        meet_end_time VARCHAR(20),
        secret_wish TEXT,
        wish_unlock_at TIMESTAMPTZ,
        expected_gift TEXT,
        meet_expectation TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ Connected to Render PostgreSQL & verified hangout_responses table.');
  } catch (err) {
    console.error('⚠️  PostgreSQL connection error:', err.message);
  }
}

app.post('/api/responses', async (req, res) => {
  const d = req.body;
  const coords = d.chosen_place_coords || {};
  if (!pool) {
    console.log('📩 Received response (no DB configured):', d);
    return res.status(200).json({ ok: true, mode: 'memory_only' });
  }
  try {
    const query = `
      INSERT INTO hangout_responses (
        event_type, nickname_or_name, guest_email, excitement_pct,
        selected_vibe, chosen_place_name, chosen_place_lat, chosen_place_lng,
        meet_date, meet_start_time, meet_end_time,
        secret_wish, wish_unlock_at, expected_gift, meet_expectation
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING id, created_at;
    `;
    const values = [
      d.event_type || 'invite_update',
      d.nickname_or_name || null,
      d.guest_email || null,
      d.excitement_pct ?? null,
      d.selected_vibe || null,
      d.chosen_place_name || null,
      coords.lat ?? null,
      coords.lng ?? null,
      d.meet_date || null,
      d.meet_start_time || null,
      d.meet_end_time || null,
      d.secret_wish || null,
      d.wish_unlock_at || null,
      d.expected_gift || null,
      d.meet_expectation || null
    ];
    const result = await pool.query(query, values);
    res.status(201).json({ ok: true, row: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/send-email', async (req, res) => {
  const { to_email, subject, message } = req.body;
  if (!process.env.RESEND_API_KEY) {
    return res.status(400).json({ ok: false, error: 'RESEND_API_KEY missing in .env' });
  }
  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'First Meet Invite <onboarding@resend.dev>',
        to: [to_email],
        subject,
        text: message
      })
    });
    const data = await emailRes.json();
    if (!emailRes.ok) return res.status(400).json({ ok: false, error: data });
    res.json({ ok: true, id: data.id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n✨ First-Time Hangout Website live at: http://localhost:${PORT}`);
    console.log(`📡 Render Postgres endpoint:          http://localhost:${PORT}/api/responses`);
    console.log(`📧 Email API endpoint:                http://localhost:${PORT}/api/send-email\n`);
  });
});
