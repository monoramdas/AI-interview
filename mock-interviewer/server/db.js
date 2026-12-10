import Database from "better-sqlite3";

// Initialize SQLite database
const db = new Database("interview.db");

// Enable WAL mode for concurrent reads
db.pragma("journal_mode = WAL");

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS interviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    level TEXT NOT NULL,
    cv_json TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    final_score REAL,
    report_json TEXT
  );

  CREATE TABLE IF NOT EXISTS turns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    interview_id INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT,
    evaluation_json TEXT,
    order_index INTEGER NOT NULL,
    FOREIGN KEY (interview_id) REFERENCES interviews(id)
  );
`);

export default db;