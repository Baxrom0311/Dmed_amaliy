-- Talaba GPA kalkulyatori — SQLite baza sxemasi. Har ishga tushishda xavfsiz bajariladi (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS groups (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- masalan: 211-guruh
  faculty   TEXT NOT NULL DEFAULT '',              -- yo'nalish
  year      INTEGER NOT NULL DEFAULT 1             -- kurs
);

CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY,
  role       TEXT NOT NULL CHECK (role IN ('student','teacher','admin')),
  login      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash  TEXT NOT NULL,
  full_name  TEXT NOT NULL,
  group_id   INTEGER REFERENCES groups(id),        -- faqat talaba
  department TEXT NOT NULL DEFAULT '',             -- o'qituvchi kafedrasi
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,                     -- tokenning SHA-256 xeshi
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS semesters (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,                        -- 2025-kuz, 4-semestr ...
  ord        INTEGER NOT NULL UNIQUE,              -- tartib raqami
  is_current INTEGER NOT NULL DEFAULT 0,
  locked     INTEGER NOT NULL DEFAULT 0            -- yopilgan semestrda baho o'zgarmaydi
);

-- Fan: bitta guruhga bitta semestrda o'qitiladigan kurs
CREATE TABLE IF NOT EXISTS subjects (
  id          INTEGER PRIMARY KEY,
  code        TEXT NOT NULL,
  name        TEXT NOT NULL,
  credits     INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 15),
  semester_id INTEGER NOT NULL REFERENCES semesters(id),
  group_id    INTEGER NOT NULL REFERENCES groups(id),
  teacher_id  INTEGER REFERENCES users(id),
  UNIQUE (code, group_id, semester_id)
);

CREATE TABLE IF NOT EXISTS enrollments (
  id         INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id),
  score      REAL CHECK (score IS NULL OR (score >= 0 AND score <= 100)),  -- NULL = hali baholanmagan
  graded_at  TEXT,
  graded_by  INTEGER REFERENCES users(id),
  UNIQUE (subject_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_enr_student ON enrollments(student_id);

-- Baho shkalasi: ball → harf → ochko (admin tahrirlaydi)
CREATE TABLE IF NOT EXISTS grade_scale (
  letter    TEXT PRIMARY KEY,
  min_score INTEGER NOT NULL UNIQUE,
  points    REAL NOT NULL
);

-- Bahoga e'tiroz
CREATE TABLE IF NOT EXISTS appeals (
  id            INTEGER PRIMARY KEY,
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  reason        TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  old_score     REAL,
  new_score     REAL,
  reply         TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  resolved_at   TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'info',
  read       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id),
  action     TEXT NOT NULL,
  details    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
