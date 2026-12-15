import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.VERCEL ? '/tmp/namaa_al_qiyam.db' : path.join(__dirname, 'namaa_al_qiyam.db');

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT DEFAULT '#15803d',
      logo_url TEXT,
      leader_id INTEGER,
      deputy_id INTEGER,
      group_points INTEGER DEFAULT 0,
      league_points INTEGER DEFAULT 0,
      cultural_points INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'supervisor', 'participant')),
      full_name TEXT NOT NULL,
      username TEXT UNIQUE,
      password_hash TEXT,
      access_code_hash TEXT,
      email TEXT,
      group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      group_role TEXT DEFAULT 'member' CHECK(group_role IN ('member', 'leader', 'deputy')),
      is_active INTEGER DEFAULT 1,
      permissions TEXT DEFAULT '{}',
      individual_points INTEGER DEFAULT 0,
      task_points INTEGER DEFAULT 0,
      attendance_points INTEGER DEFAULT 0,
      activity_points INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      created_by INTEGER REFERENCES users(id),
      publish_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      due_at DATETIME,
      task_type TEXT NOT NULL,
      points INTEGER DEFAULT 10,
      target_audience TEXT DEFAULT 'all' CHECK(target_audience IN ('all', 'group', 'participant')),
      target_group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      target_participant_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      attachment_url TEXT,
      status TEXT DEFAULT 'جديدة',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS task_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      answer_text TEXT,
      attachment_url TEXT,
      status TEXT DEFAULT 'تم التسليم',
      points_awarded INTEGER DEFAULT 0,
      reviewer_notes TEXT,
      reviewed_by INTEGER REFERENCES users(id),
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      UNIQUE(task_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      image_url TEXT,
      trip_date TEXT,
      departure_time TEXT,
      return_time TEXT,
      location TEXT,
      map_url TEXT,
      fees REAL DEFAULT 0,
      seats_total INTEGER DEFAULT 30,
      registration_deadline TEXT,
      conditions TEXT,
      instructions TEXT,
      publish_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'منشورة',
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS trip_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contact_phone TEXT,
      guardian_name TEXT NOT NULL,
      guardian_phone TEXT NOT NULL,
      guardian_approval TEXT DEFAULT 'بانتظار الموافقة',
      approval_file_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(trip_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      session_date TEXT NOT NULL,
      points_value INTEGER DEFAULT 10,
      created_by INTEGER REFERENCES users(id),
      is_approved INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pre_status TEXT DEFAULT 'لم يحدد',
      actual_status TEXT DEFAULT 'لم يسجل',
      points_awarded INTEGER DEFAULT 0,
      recorded_by INTEGER REFERENCES users(id),
      notes TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(session_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS cultural_competitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      competition_date TEXT,
      results_json TEXT DEFAULT '[]',
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      image_url TEXT,
      category TEXT DEFAULT 'أخبار',
      created_by INTEGER REFERENCES users(id),
      publish_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS group_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      hashtags TEXT DEFAULT '',
      image_url TEXT,
      likes_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES media_posts(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT,
      attachment_url TEXT,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      details TEXT,
      previous_value TEXT,
      new_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe migrations
  try { db.exec('ALTER TABLE announcements ADD COLUMN image_url TEXT;'); } catch { /* exists */ }
  try { db.exec('ALTER TABLE users ADD COLUMN access_code_plain TEXT;'); } catch { /* exists */ }

  // Seed default settings
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insertSetting.run('season_name', 'الموسم الأول 1448هـ');
  insertSetting.run('attendance_default_points', '10');

  // Seed Super Admin if not exists (access code: 00990099)
  const adminExists = db.prepare("SELECT id FROM users WHERE role = 'super_admin'").get();
  if (!adminExists) {
    const adminCodeHash = bcrypt.hashSync('00990099', 10);
    db.prepare(`
      INSERT INTO users (role, full_name, access_code_hash, permissions)
      VALUES ('super_admin', 'المدير العام', ?, '{"all": true}')
    `).run(adminCodeHash);
  }

  // Seed initial 26 participants if no participants exist (WITHOUT assigning any group!)
  const participantCount = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'participant'").get();
  if (participantCount.cnt === 0) {
    const initialParticipants = [
      'حمزة محمد بخاري',
      'عبدالعزيز عيسى الحاج',
      'أحمد أمير',
      'أحمد عبد القادر',
      'أحمد عيسى الحاج',
      'أمين عادل',
      'براء معتز',
      'تركي الطريقي',
      'حازم خضر الهوساوي',
      'حسان محمد بخاري',
      'حمزة عبد الرحمن الشرف',
      'زياد منطلق الحربي',
      'سفيان أنور عزي المحوري',
      'سيد حذيفة',
      'عبد الإله إبراهيم بشير',
      'عبد الرحمن الموسى',
      'عبد الرحمن بارودي',
      'عبد العزيز ياسر',
      'عبدالله سالم الخريشي',
      'عماد رائد الجهني',
      'عمر محمد',
      'فارس محمد عالم',
      'مؤيد عصام',
      'محمد دفع الله',
      'محمد سالم الخريشي',
      'محمد سيد يوسف الأمين'
    ];

    const defaultPassHash = bcrypt.hashSync('123456', 10);
    const insertParticipant = db.prepare(`
      INSERT INTO users (role, full_name, username, password_hash, group_id, group_role, is_active)
      VALUES ('participant', ?, ?, ?, NULL, 'member', 1)
    `);

    initialParticipants.forEach((name, idx) => {
      insertParticipant.run(name, `p${idx + 1}`, defaultPassHash);
    });
  }
}

export function logAudit(actorId, actorName, actionType, details, previousValue = null, newValue = null) {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, actor_name, action_type, details, previous_value, new_value)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorId, actorName, actionType, details, previousValue, newValue);
}

export default db;

