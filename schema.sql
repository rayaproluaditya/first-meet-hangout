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
