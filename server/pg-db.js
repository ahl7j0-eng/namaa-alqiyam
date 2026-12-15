import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 10000,
  max: 5
});

function convertPlaceholders(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export async function get(sql, ...params) {
  const res = await pool.query(convertPlaceholders(sql), params);
  return res.rows[0] || null;
}

export async function all(sql, ...params) {
  const res = await pool.query(convertPlaceholders(sql), params);
  return res.rows;
}

export async function run(sql, ...params) {
  let pgSql = convertPlaceholders(sql);
  const isInsert = /^\s*INSERT\s+/i.test(pgSql) && !/RETURNING\s+/i.test(pgSql);
  if (isInsert) {
    pgSql += ' RETURNING id';
  }
  const res = await pool.query(pgSql, params);
  return { lastInsertRowid: res.rows[0]?.id ?? null, rowCount: res.rowCount };
}

export async function logAudit(actorId, actorName, actionType, details, previousValue = null, newValue = null) {
  await pool.query(
    `INSERT INTO audit_logs (actor_id, actor_name, action_type, details, previous_value, new_value)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actorId, actorName, actionType, details, previousValue, newValue]
  );
}

export async function initNeonDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS groups (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT DEFAULT '#15803d',
      logo_url TEXT,
      leader_id INTEGER,
      deputy_id INTEGER,
      group_points INTEGER DEFAULT 0,
      league_points INTEGER DEFAULT 0,
      cultural_points INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'supervisor', 'participant')),
      full_name TEXT NOT NULL,
      username TEXT UNIQUE,
      password_hash TEXT,
      access_code_hash TEXT,
      access_code_plain TEXT,
      email TEXT,
      group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      group_role TEXT DEFAULT 'member' CHECK(group_role IN ('member', 'leader', 'deputy')),
      is_active INTEGER DEFAULT 1,
      permissions TEXT DEFAULT '{}',
      individual_points INTEGER DEFAULT 0,
      task_points INTEGER DEFAULT 0,
      attendance_points INTEGER DEFAULT 0,
      activity_points INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      created_by INTEGER REFERENCES users(id),
      publish_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      due_at TIMESTAMP,
      task_type TEXT NOT NULL,
      points INTEGER DEFAULT 10,
      target_audience TEXT DEFAULT 'all',
      target_group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      target_participant_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      attachment_url TEXT,
      status TEXT DEFAULT 'جديدة',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS task_submissions (
      id SERIAL PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      answer_text TEXT,
      attachment_url TEXT,
      status TEXT DEFAULT 'تم التسليم',
      points_awarded INTEGER DEFAULT 0,
      reviewer_notes TEXT,
      reviewed_by INTEGER REFERENCES users(id),
      submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TIMESTAMP,
      UNIQUE(task_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS trips (
      id SERIAL PRIMARY KEY,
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
      publish_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'منشورة',
      created_by INTEGER REFERENCES users(id),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS trip_registrations (
      id SERIAL PRIMARY KEY,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contact_phone TEXT,
      guardian_name TEXT NOT NULL,
      guardian_phone TEXT NOT NULL,
      guardian_approval TEXT DEFAULT 'بانتظار الموافقة',
      approval_file_url TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(trip_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      session_date TEXT NOT NULL,
      points_value INTEGER DEFAULT 10,
      created_by INTEGER REFERENCES users(id),
      is_approved INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id SERIAL PRIMARY KEY,
      session_id INTEGER NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
      participant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pre_status TEXT DEFAULT 'لم يحدد',
      actual_status TEXT DEFAULT 'لم يسجل',
      points_awarded INTEGER DEFAULT 0,
      recorded_by INTEGER REFERENCES users(id),
      notes TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(session_id, participant_id)
    );

    CREATE TABLE IF NOT EXISTS cultural_competitions (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      competition_date TEXT,
      results_json TEXT DEFAULT '[]',
      created_by INTEGER REFERENCES users(id),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      image_url TEXT,
      category TEXT DEFAULT 'أخبار',
      created_by INTEGER REFERENCES users(id),
      publish_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS group_messages (
      id SERIAL PRIMARY KEY,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT,
      attachment_url TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      details TEXT,
      previous_value TEXT,
      new_value TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Seed Super Admin if not exists
  const admin = await get("SELECT id FROM users WHERE role = 'super_admin'");
  if (!admin) {
    const hash = bcrypt.hashSync('00990099', 10);
    await pool.query(
      "INSERT INTO users (role, full_name, username, access_code_hash, permissions) VALUES ('super_admin', 'المدير العام', 'admin', $1, '{\"all\": true}')",
      [hash]
    );
  }

  // Seed 26 initial participants if none exist
  const pCount = await get("SELECT COUNT(*)::int as cnt FROM users WHERE role = 'participant'");
  if (!pCount || pCount.cnt === 0) {
    const initialParticipants = [
      'حمزة محمد بخاري', 'عبدالعزيز عيسى الحاج', 'أحمد أمير', 'أحمد عبد القادر',
      'أحمد عيسى الحاج', 'أمين عادل', 'براء معتز', 'تركي الطريقي',
      'حازم خضر الهوساوي', 'حسان محمد بخاري', 'حمزة عبد الرحمن الشرف', 'زياد منطلق الحربي',
      'سفيان أنور عزي المحوري', 'سيد حذيفة', 'عبد الإله إبراهيم بشير', 'عبد الرحمن الموسى',
      'عبد الرحمن بارودي', 'عبد العزيز ياسر', 'عبدالله سالم الخريشي', 'عماد رائد الجهني',
      'عمر محمد', 'فارس محمد عالم', 'مؤيد عصام', 'محمد دفع الله',
      'محمد سالم الخريشي', 'محمد سيد يوسف الأمين'
    ];
    const defaultPassHash = bcrypt.hashSync('123456', 10);
    for (let i = 0; i < initialParticipants.length; i++) {
      await pool.query(
        "INSERT INTO users (role, full_name, username, password_hash, group_id, group_role, is_active) VALUES ('participant', $1, $2, $3, NULL, 'member', 1)",
        [initialParticipants[i], `p${i + 1}`, defaultPassHash]
      );
    }
  }
}

export default pool;

