CREATE TABLE IF NOT EXISTS teacher (
  teacher_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student (
  usn      TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  semester INTEGER NOT NULL,
  branch   TEXT NOT NULL,
  section  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classroom (
  room_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  room_number    TEXT NOT NULL,
  rows_count     INTEGER NOT NULL,
  columns_count  INTEGER NOT NULL,
  seats_per_bench INTEGER NOT NULL CHECK (seats_per_bench IN (2, 3))
);

CREATE TABLE IF NOT EXISTS exam (
  exam_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  subject    TEXT NOT NULL,
  semester   INTEGER NOT NULL,
  branch     TEXT NOT NULL,
  exam_date  TEXT NOT NULL, -- Stored as YYYY-MM-DD
  exam_time  TEXT NOT NULL, -- Stored as HH:MM
  teacher_id INTEGER NOT NULL,
  FOREIGN KEY (teacher_id) REFERENCES teacher(teacher_id)
);

CREATE TABLE IF NOT EXISTS student_exam (
  usn      TEXT,
  exam_id  INTEGER,
  PRIMARY KEY (usn, exam_id),
  FOREIGN KEY (usn) REFERENCES student(usn),
  FOREIGN KEY (exam_id) REFERENCES exam(exam_id)
);

CREATE TABLE IF NOT EXISTS seating_allocation (
  allocation_id INTEGER PRIMARY KEY AUTOINCREMENT,
  usn           TEXT NOT NULL,
  exam_id       INTEGER NOT NULL,
  room_id       INTEGER NOT NULL,
  bench_number  INTEGER NOT NULL,
  seat_position TEXT NOT NULL CHECK (seat_position IN ('LEFT', 'MIDDLE', 'RIGHT')),
  FOREIGN KEY (usn) REFERENCES student(usn),
  FOREIGN KEY (exam_id) REFERENCES exam(exam_id),
  FOREIGN KEY (room_id) REFERENCES classroom(room_id),
  UNIQUE (room_id, bench_number, seat_position, exam_id)
);

-- Seed a default teacher account (password: admin123)
INSERT OR IGNORE INTO teacher (teacher_id, name, email, password)
VALUES (1, 'Admin', 'admin@college.edu', '$2a$10$wT8vP4Q0/fE076uI8e9QPOZ1P8Hn96J30k0z3N81vIu023h5FhV5G');
