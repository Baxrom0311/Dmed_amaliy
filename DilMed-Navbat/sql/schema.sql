-- DilMed-Navbat ma'lumotlar bazasi sxemasi (SQLite)
-- Dastur har ishga tushganda bu faylni bajaradi; jadvallar faqat yo'q bo'lsa yaratiladi.

-- Foydalanuvchilar: bemor, shifokor va admin bitta jadvalda, rol ustuni bilan
CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  role        TEXT NOT NULL CHECK (role IN ('patient','doctor','admin')),
  login       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash   TEXT NOT NULL,                 -- PBKDF2-SHA256, ochiq parol saqlanmaydi
  full_name   TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  birth_date  TEXT NOT NULL DEFAULT '',
  gender      TEXT NOT NULL DEFAULT '',
  address     TEXT NOT NULL DEFAULT '',
  blood_type  TEXT NOT NULL DEFAULT '',
  allergies   TEXT NOT NULL DEFAULT '',
  chronic     TEXT NOT NULL DEFAULT '',
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Kirish sessiyalari (brauzer cookie'sidagi token)
CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,              -- tokenning SHA-256 xeshi
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hospitals (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT NOT NULL,
  address  TEXT NOT NULL DEFAULT '',
  hours    TEXT NOT NULL DEFAULT '',
  phone    TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS departments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  hospital_id  INTEGER NOT NULL REFERENCES hospitals(id),
  name         TEXT NOT NULL
);

-- Shifokorga xos ma'lumotlar (users jadvalining kengaytmasi)
CREATE TABLE IF NOT EXISTS doctors (
  user_id               INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  department_id         INTEGER NOT NULL REFERENCES departments(id),
  specialty             TEXT NOT NULL,
  room                  TEXT NOT NULL DEFAULT '',
  experience            INTEGER NOT NULL DEFAULT 0,
  bio                   TEXT NOT NULL DEFAULT '',
  slot_minutes          INTEGER NOT NULL DEFAULT 20,   -- bitta qabul davomiyligi
  accepting             INTEGER NOT NULL DEFAULT 1,    -- yangi bemor qabul qiladimi
  not_accepting_reason  TEXT NOT NULL DEFAULT ''
);

-- Haftalik ish jadvali: 1 = dushanba ... 7 = yakshanba
CREATE TABLE IF NOT EXISTS schedules (
  doctor_id   INTEGER NOT NULL REFERENCES doctors(user_id) ON DELETE CASCADE,
  weekday     INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time  TEXT NOT NULL,
  end_time    TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (doctor_id, weekday)
);

CREATE TABLE IF NOT EXISTS day_offs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id  INTEGER NOT NULL REFERENCES doctors(user_id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  reason     TEXT NOT NULL DEFAULT '',
  UNIQUE (doctor_id, date)
);

-- Navbatlar (chiptalar)
-- holat: pending → confirmed → in_progress → done
--        pending → rejected | cancelled;  confirmed → cancel_requested → cancelled | confirmed
--        confirmed/in_progress → no_show
CREATE TABLE IF NOT EXISTS appointments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id     INTEGER NOT NULL REFERENCES users(id),
  doctor_id      INTEGER NOT NULL REFERENCES doctors(user_id),
  date           TEXT NOT NULL,
  time           TEXT NOT NULL,
  ticket         TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','confirmed','cancel_requested','in_progress','done','rejected','cancelled','no_show')),
  complaint      TEXT NOT NULL DEFAULT '',
  reject_reason  TEXT NOT NULL DEFAULT '',
  cancel_reason  TEXT NOT NULL DEFAULT '',
  cancel_reply   TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  called_at      TEXT,
  finished_at    TEXT
);
-- Bir vaqtga ikki kishi yozilib qolmasligi uchun (bekor qilinganlar hisobga olinmaydi)
CREATE UNIQUE INDEX IF NOT EXISTS ux_appt_slot ON appointments(doctor_id, date, time)
  WHERE status NOT IN ('cancelled','rejected');
CREATE INDEX IF NOT EXISTS ix_appt_patient ON appointments(patient_id, date);
CREATE INDEX IF NOT EXISTS ix_appt_doctor ON appointments(doctor_id, date, status);

-- Kasallik tarixi: shifokor xulosalari (doctor_id bor) va bemorning shaxsiy yozuvlari (doctor_id NULL)
CREATE TABLE IF NOT EXISTS medical_records (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id       INTEGER REFERENCES users(id),
  appointment_id  INTEGER REFERENCES appointments(id),
  date            TEXT NOT NULL,
  title           TEXT NOT NULL DEFAULT '',
  diagnosis       TEXT NOT NULL DEFAULT '',
  complaints      TEXT NOT NULL DEFAULT '',
  treatment       TEXT NOT NULL DEFAULT '',
  notes           TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS ix_rec_patient ON medical_records(patient_id, date);

CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'info',   -- info | good | bad
  read        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Amallar jurnali (admin ko'radi)
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id),
  action      TEXT NOT NULL,
  details     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
