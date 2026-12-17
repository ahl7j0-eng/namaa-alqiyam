import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import db, { initDatabase, logAudit } from './db.js';
import * as pgDb from './pg-db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'namaa_al_qiyam_secret_key_1448';

const usePg = Boolean(process.env.DATABASE_URL);
if (!usePg) initDatabase();
const q = {
  get: async (sql, ...p) => (usePg ? pgDb.get(sql, ...p) : db.prepare(sql).get(...p)),
  all: async (sql, ...p) => (usePg ? pgDb.all(sql, ...p) : db.prepare(sql).all(...p)),
  run: async (sql, ...p) => (usePg ? pgDb.run(sql, ...p) : db.prepare(sql).run(...p)),
  audit: async (...a) => (usePg ? pgDb.logAudit(...a) : await q.audit(...a)),
};

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Auth Middleware
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'غير مصرح بالوصول، يرجى تسجيل الدخول' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await q.get(`
      SELECT u.id, u.role, u.full_name, u.username, u.email, u.group_id, u.group_role,
             u.is_active, u.permissions, u.individual_points, u.task_points,
             u.attendance_points, u.activity_points, g.name as group_name, g.color as group_color
      FROM users u
      LEFT JOIN groups g ON u.group_id = g.id
      WHERE u.id = ?
    `, decoded.id);

    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'الحساب غير نشط أو غير موجود' });
    }
    user.permissions = JSON.parse(user.permissions || '{}');
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'جلسة غير صالحة أو منتهية' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'ليس لديك صلاحية لتنفيذ هذا الإجراء' });
    }
    next();
  };
}

// Scheduled publisher (runs every 60s locally)
if (!process.env.VERCEL) {
  setInterval(async () => {
    try {
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      await q.run("UPDATE trips SET status = 'منشورة' WHERE status = 'مجدولة' AND publish_at <= ?", now);
    } catch (e) {
      console.error('Scheduler error:', e);
    }
  }, 60000);
}

// ==================== AUTH ====================
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });

  const uname = username.trim().toLowerCase();
  if (uname === 'admin') {
    const admin = await q.get("SELECT * FROM users WHERE role = 'super_admin' AND is_active = 1");
    if (!admin || !admin.access_code_hash || !bcrypt.compareSync(password, admin.access_code_hash)) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }
    const token = jwt.sign({ id: admin.id, role: admin.role }, JWT_SECRET, { expiresIn: '7d' });
    await q.audit(admin.id, admin.full_name, 'تسجيل دخول', 'دخول المدير العام إلى المنصة');
    return res.json({
      token,
      user: { id: admin.id, role: admin.role, full_name: admin.full_name, permissions: JSON.parse(admin.permissions || '{}') }
    });
  }

  const user = await q.get(`
    SELECT u.*, g.name as group_name, g.color as group_color
    FROM users u LEFT JOIN groups g ON u.group_id = g.id
    WHERE u.username = ? AND u.is_active = 1
  `, username.trim());

  if (!user || !user.password_hash || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  await q.audit(user.id, user.full_name, 'تسجيل دخول', `دخول ${user.full_name} إلى المنصة`);
  res.json({
    token,
    user: {
      id: user.id, role: user.role, full_name: user.full_name, username: user.username, email: user.email,
      group_id: user.group_id, group_name: user.group_name, group_color: user.group_color, group_role: user.group_role,
      individual_points: user.individual_points, task_points: user.task_points,
      attendance_points: user.attendance_points, activity_points: user.activity_points
    }
  });
});

app.post('/api/auth/qr-login', async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'رمز الباركود غير صالح' });
  const user = await q.get(`
    SELECT u.*, g.name as group_name, g.color as group_color
    FROM users u LEFT JOIN groups g ON u.group_id = g.id
    WHERE u.username = ? AND u.role = 'participant' AND u.is_active = 1
  `, username.trim());
  if (!user) return res.status(401).json({ error: 'الحساب غير موجود أو معطل' });
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  await q.audit(user.id, user.full_name, 'دخول بالباركود', 'دخول المشارك عبر رمز QR');
  res.json({
    token,
    user: {
      id: user.id, role: user.role, full_name: user.full_name, username: user.username, email: user.email,
      group_id: user.group_id, group_name: user.group_name, group_color: user.group_color, group_role: user.group_role,
      individual_points: user.individual_points, task_points: user.task_points,
      attendance_points: user.attendance_points, activity_points: user.activity_points
    }
  });
});

app.post('/api/auth/supervisor-login', async (req, res) => {
  const { accessCode } = req.body;
  if (!accessCode) return res.status(400).json({ error: 'يرجى إدخال رمز الدخول' });

  const candidates = await q.all(`
    SELECT * FROM users WHERE role IN ('super_admin', 'supervisor') AND is_active = 1
  `);

  const matched = candidates.find(u => u.access_code_hash && bcrypt.compareSync(String(accessCode).trim(), u.access_code_hash));
  if (!matched) {
    return res.status(401).json({ error: 'رمز الدخول غير صحيح أو الحساب معطل' });
  }

  const token = jwt.sign({ id: matched.id, role: matched.role }, JWT_SECRET, { expiresIn: '7d' });
  await q.audit(matched.id, matched.full_name, 'تسجيل دخول', `دخول ${matched.role === 'super_admin' ? 'المدير العام' : 'المشرف'} إلى المنصة`);
  res.json({
    token,
    user: {
      id: matched.id,
      role: matched.role,
      full_name: matched.full_name,
      permissions: JSON.parse(matched.permissions || '{}')
    }
  });
});

app.post('/api/auth/participant-login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });

  const user = await q.get(`
    SELECT u.*, g.name as group_name, g.color as group_color
    FROM users u LEFT JOIN groups g ON u.group_id = g.id
    WHERE u.username = ? AND u.role = 'participant'
  `, username.trim());

  if (!user || !user.is_active || !user.password_hash || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  await q.audit(user.id, user.full_name, 'تسجيل دخول', 'دخول المشارك إلى المنصة');
  res.json({
    token,
    user: {
      id: user.id,
      role: user.role,
      full_name: user.full_name,
      username: user.username,
      email: user.email,
      group_id: user.group_id,
      group_name: user.group_name,
      group_color: user.group_color,
      group_role: user.group_role,
      individual_points: user.individual_points,
      task_points: user.task_points,
      attendance_points: user.attendance_points,
      activity_points: user.activity_points
    }
  });
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

app.put('/api/auth/profile', authenticate, async (req, res) => {
  const { username, password, email } = req.body;
  const userId = req.user.id;

  if (username && username !== req.user.username) {
    const exists = await q.get('SELECT id FROM users WHERE username = ? AND id != ?', username.trim(), userId);
    if (exists) return res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' });
    await q.run('UPDATE users SET username = ? WHERE id = ?', username.trim(), userId);
  }
  if (email !== undefined) {
    await q.run('UPDATE users SET email = ? WHERE id = ?', email.trim() || null, userId);
  }
  await q.audit(userId, req.user.full_name, 'تغيير بيانات حساب', 'تحديث اسم المستخدم أو البريد الإلكتروني');
  res.json({ message: 'تم تحديث بيانات الحساب بنجاح' });
});

// ==================== UPLOAD ====================
app.post('/api/upload', authenticate, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'لم يتم رفع أي ملف' });
  res.json({ url: `/uploads/${req.file.filename}`, originalName: req.file.originalname });
});

// ==================== STATS & DASHBOARD ====================
app.get('/api/stats', authenticate, async (req, res) => {
  const totalParticipants = await q.get("SELECT COUNT(*) as c FROM users WHERE role = 'participant'").c;
  const totalSupervisors = await q.get("SELECT COUNT(*) as c FROM users WHERE role = 'supervisor' AND is_active = 1").c;
  const totalGroups = await q.get("SELECT COUNT(*) as c FROM groups").c;
  const totalTasks = await q.get("SELECT COUNT(*) as c FROM tasks").c;
  const completedSubmissions = await q.get("SELECT COUNT(*) as c FROM task_submissions WHERE status = 'مقبولة'").c;
  const totalTrips = await q.get("SELECT COUNT(*) as c FROM trips").c;
  const totalTripRegistrations = await q.get("SELECT COUNT(*) as c FROM trip_registrations").c;

  const attendanceTotal = await q.get("SELECT COUNT(*) as c FROM attendance_records WHERE actual_status != 'لم يسجل'").c;
  const attendancePresent = await q.get("SELECT COUNT(*) as c FROM attendance_records WHERE actual_status = 'حاضر'").c;
  const attendanceRate = attendanceTotal > 0 ? Math.round((attendancePresent / attendanceTotal) * 100) : 0;

  const totalIndividualPoints = await q.get("SELECT COALESCE(SUM(individual_points), 0) as s FROM users WHERE role = 'participant'").s;
  const totalGroupPoints = await q.get("SELECT COALESCE(SUM(group_points), 0) as s FROM groups").s;

  const topGroups = await q.all("SELECT id, name, color, group_points, league_points, cultural_points FROM groups ORDER BY league_points DESC, group_points DESC");
  const topParticipants = await q.all(`
    SELECT u.id, u.full_name, u.individual_points, u.task_points, u.attendance_points, u.activity_points, g.name as group_name, g.color as group_color
    FROM users u LEFT JOIN groups g ON u.group_id = g.id
    WHERE u.role = 'participant'
    ORDER BY u.individual_points DESC, u.full_name ASC
  `);

  res.json({
    totalParticipants,
    totalSupervisors,
    totalGroups,
    totalTasks,
    completedSubmissions,
    totalTrips,
    totalTripRegistrations,
    attendanceRate,
    totalIndividualPoints,
    totalGroupPoints,
    topGroups,
    topParticipants
  });
});

// ==================== PARTICIPANTS ====================
app.get('/api/participants', authenticate, async (req, res) => {
  const { search, groupId } = req.query;
  let sql = `
    SELECT u.id, u.full_name, u.username, u.access_code_plain, u.email, u.group_id, u.group_role, u.is_active,
           u.individual_points, u.task_points, u.attendance_points, u.activity_points, u.created_at,
           g.name as group_name, g.color as group_color
    FROM users u LEFT JOIN groups g ON u.group_id = g.id
    WHERE u.role = 'participant'
  `;
  const params = [];
  if (search) {
    sql += ' AND u.full_name LIKE ?';
    params.push(`%${search}%`);
  }
  if (groupId === 'none') {
    sql += ' AND u.group_id IS NULL';
  } else if (groupId) {
    sql += ' AND u.group_id = ?';
    params.push(Number(groupId));
  }
  sql += ' ORDER BY u.individual_points DESC, u.full_name ASC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/participants', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { full_name, username, password, email, group_id } = req.body;
  if (!full_name || !username || !password) {
    return res.status(400).json({ error: 'الاسم الكامل واسم المستخدم وكلمة المرور مطلوبة' });
  }
  const exists = await q.get('SELECT id FROM users WHERE username = ?', username.trim());
  if (exists) return res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' });

  const hash = bcrypt.hashSync(password, 10);
  const info = await q.run(`
    INSERT INTO users (role, full_name, username, password_hash, access_code_plain, email, group_id, group_role, is_active)
    VALUES ('participant', ?, ?, ?, ?, ?, ?, 'member', 1)
  `, full_name.trim(), username.trim(), hash, password, email?.trim() || null, group_id || null);

  await q.audit(req.user.id, req.user.full_name, 'إضافة مشارك', `تمت إضافة المشارك: ${full_name.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تمت إضافة المشارك بنجاح' });
});

app.put('/api/participants/:id', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { id } = req.params;
  const { full_name, username, password, email, group_id, group_role, is_active } = req.body;
  const target = await q.get("SELECT * FROM users WHERE id = ? AND role = 'participant'", id);
  if (!target) return res.status(404).json({ error: 'المشارك غير موجود' });

  if (username && username !== target.username) {
    const dup = await q.get('SELECT id FROM users WHERE username = ? AND id != ?', username.trim(), id);
    if (dup) return res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' });
  }

  const newPassHash = password ? bcrypt.hashSync(password, 10) : target.password_hash;
  await q.run(`
    UPDATE users SET full_name = ?, username = ?, password_hash = ?, email = ?, group_id = ?, group_role = ?, is_active = ?
    WHERE id = ?
  `, 
    full_name?.trim() || target.full_name,
    username?.trim() || target.username,
    newPassHash,
    email !== undefined ? (email?.trim() || null) : target.email,
    group_id !== undefined ? (group_id || null) : target.group_id,
    group_role || target.group_role,
    is_active !== undefined ? (is_active ? 1 : 0) : target.is_active,
    id
  );

  await q.audit(req.user.id, req.user.full_name, 'تعديل مشارك', `تحديث بيانات المشارك: ${full_name || target.full_name}`);
  res.json({ message: 'تم تحديث بيانات المشارك' });
});

app.delete('/api/participants/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  const target = await q.get("SELECT full_name FROM users WHERE id = ? AND role = 'participant'", req.params.id);
  if (!target) return res.status(404).json({ error: 'المشارك غير موجود' });
  await q.run('DELETE FROM users WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف مشارك', `تم حذف المشارك: ${target.full_name}`);
  res.json({ message: 'تم حذف المشارك بنجاح' });
});

app.get('/api/participants/:id/history', authenticate, async (req, res) => {
  const { id } = req.params;
  const submissions = await q.all(`
    SELECT ts.*, t.title as task_title, t.task_type
    FROM task_submissions ts JOIN tasks t ON ts.task_id = t.id
    WHERE ts.participant_id = ? ORDER BY ts.submitted_at DESC
  `, id);
  const attendance = await q.all(`
    SELECT ar.*, s.title as session_title, s.session_date
    FROM attendance_records ar JOIN attendance_sessions s ON ar.session_id = s.id
    WHERE ar.participant_id = ? ORDER BY s.session_date DESC
  `, id);
  res.json({ submissions, attendance });
});

// ==================== SUPERVISORS ====================
app.get('/api/supervisors', authenticate, requireRole('super_admin'), async (req, res) => {
  const rows = await q.all(`
    SELECT id, full_name, username, access_code_plain, is_active, permissions, created_at
    FROM users WHERE role = 'supervisor' ORDER BY created_at DESC
  `).map(r => ({ ...r, permissions: JSON.parse(r.permissions || '{}') }));
  res.json(rows);
});

app.post('/api/supervisors', authenticate, requireRole('super_admin'), async (req, res) => {
  const { full_name, username, password, permissions } = req.body;
  if (!full_name || !username || !password) {
    return res.status(400).json({ error: 'الاسم الكامل واسم المستخدم وكلمة المرور مطلوبة' });
  }
  const exists = await q.get('SELECT id FROM users WHERE username = ?', username.trim());
  if (exists) return res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' });

  const passHash = bcrypt.hashSync(password, 10);
  const codeHash = bcrypt.hashSync(password, 10);
  const info = await q.run(`
    INSERT INTO users (role, full_name, username, password_hash, access_code_hash, access_code_plain, permissions, is_active)
    VALUES ('supervisor', ?, ?, ?, ?, ?, ?, 1)
  `, full_name.trim(), username.trim(), passHash, codeHash, password, JSON.stringify(permissions || {}));

  await q.audit(req.user.id, req.user.full_name, 'إنشاء مشرف', `تمت إضافة المشرف: ${full_name.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, username: username.trim(), password, accessCode: password, message: 'تم إنشاء حساب المشرف بنجاح' });
});

app.delete('/api/supervisors/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  const sup = await q.get("SELECT full_name FROM users WHERE id = ? AND role = 'supervisor'", req.params.id);
  if (!sup) return res.status(404).json({ error: 'المشرف غير موجود' });
  await q.run('DELETE FROM users WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف مشرف', `تم حذف المشرف: ${sup.full_name}`);
  res.json({ message: 'تم حذف المشرف بنجاح' });
});

app.put('/api/supervisors/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  const { full_name, permissions, is_active } = req.body;
  const sup = await q.get("SELECT * FROM users WHERE id = ? AND role = 'supervisor'", req.params.id);
  if (!sup) return res.status(404).json({ error: 'المشرف غير موجود' });

  await q.run(`
    UPDATE users SET full_name = ?, permissions = ?, is_active = ? WHERE id = ?
  `, 
    full_name?.trim() || sup.full_name,
    permissions ? JSON.stringify(permissions) : sup.permissions,
    is_active !== undefined ? (is_active ? 1 : 0) : sup.is_active,
    req.params.id
  );
  await q.audit(req.user.id, req.user.full_name, 'تعديل صلاحيات', `تحديث بيانات/صلاحيات المشرف: ${full_name || sup.full_name}`);
  res.json({ message: 'تم تحديث بيانات المشرف' });
});

app.post('/api/supervisors/:id/regenerate-code', authenticate, requireRole('super_admin'), async (req, res) => {
  const sup = await q.get("SELECT full_name FROM users WHERE id = ? AND role = 'supervisor'", req.params.id);
  if (!sup) return res.status(404).json({ error: 'المشرف غير موجود' });
  const rawCode = String(Math.floor(10000000 + Math.random() * 90000000));
  const hash = bcrypt.hashSync(rawCode, 10);
  await q.run('UPDATE users SET access_code_hash = ?, access_code_plain = ? WHERE id = ?', hash, rawCode, req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'إعادة إصدار رمز', `تم إعادة إصدار رمز الدخول للمشرف: ${sup.full_name}`);
  res.json({ accessCode: rawCode });
});

// ==================== GROUPS ====================
app.get('/api/groups', authenticate, async (req, res) => {
  const groups = await q.all(`
    SELECT g.*,
           l.full_name as leader_name,
           d.full_name as deputy_name,
           (SELECT COUNT(*) FROM users u WHERE u.group_id = g.id AND u.role = 'participant') as member_count
    FROM groups g
    LEFT JOIN users l ON g.leader_id = l.id
    LEFT JOIN users d ON g.deputy_id = d.id
    ORDER BY g.league_points DESC, g.group_points DESC, g.id ASC
  `);
  res.json(groups);
});

app.post('/api/groups', authenticate, requireRole('super_admin'), async (req, res) => {
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'اسم المجموعة مطلوب' });
  const exists = await q.get('SELECT id FROM groups WHERE name = ?', name.trim());
  if (exists) return res.status(400).json({ error: 'اسم المجموعة موجود مسبقاً' });

  const info = await q.run('INSERT INTO groups (name, color) VALUES (?, ?)', name.trim(), color || '#15803d');
  await q.audit(req.user.id, req.user.full_name, 'إنشاء مجموعة', `تم إنشاء مجموعة: ${name.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تم إنشاء المجموعة بنجاح' });
});

app.put('/api/groups/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  const { name, color, leader_id, deputy_id } = req.body;
  const g = await q.get('SELECT * FROM groups WHERE id = ?', req.params.id);
  if (!g) return res.status(404).json({ error: 'المجموعة غير موجودة' });

  await q.run('UPDATE groups SET name = ?, color = ?, leader_id = ?, deputy_id = ? WHERE id = ?', 
    name?.trim() || g.name,
    color || g.color,
    leader_id !== undefined ? (leader_id || null) : g.leader_id,
    deputy_id !== undefined ? (deputy_id || null) : g.deputy_id,
    req.params.id
  );

  // Update group_role on users
  await q.run("UPDATE users SET group_role = 'member' WHERE group_id = ?", req.params.id);
  if (leader_id) await q.run("UPDATE users SET group_role = 'leader', group_id = ? WHERE id = ?", req.params.id, leader_id);
  if (deputy_id) await q.run("UPDATE users SET group_role = 'deputy', group_id = ? WHERE id = ?", req.params.id, deputy_id);

  await q.audit(req.user.id, req.user.full_name, 'تعديل مجموعة', `تحديث بيانات مجموعة: ${name || g.name}`);
  res.json({ message: 'تم تحديث المجموعة بنجاح' });
});

app.delete('/api/groups/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  const g = await q.get('SELECT name FROM groups WHERE id = ?', req.params.id);
  if (!g) return res.status(404).json({ error: 'المجموعة غير موجودة' });
  await q.run("UPDATE users SET group_id = NULL, group_role = 'member' WHERE group_id = ?", req.params.id);
  await q.run('DELETE FROM groups WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف مجموعة', `تم حذف مجموعة: ${g.name}`);
  res.json({ message: 'تم حذف المجموعة' });
});

// ==================== POINTS ====================
app.post('/api/points/adjust', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { targetType, targetId, pointCategory, delta, reason } = req.body;
  if (!reason || delta === undefined || delta === 0) {
    return res.status(400).json({ error: 'يرجى تحديد القيمة والسبب' });
  }
  const amount = Number(delta);

  if (targetType === 'participant') {
    const u = await q.get("SELECT * FROM users WHERE id = ? AND role = 'participant'", targetId);
    if (!u) return res.status(404).json({ error: 'المشارك غير موجود' });

    const prev = u.individual_points;
    const next = Math.max(0, prev + amount);
    const col = pointCategory === 'task' ? 'task_points' : pointCategory === 'attendance' ? 'attendance_points' : 'activity_points';
    await q.run(`UPDATE users SET individual_points = ?, ${col} = MAX(0, ${col} + ?) WHERE id = ?`, next, amount, targetId);

    // Group bonus for individual points (1-5 -> +1, >5 -> +5), without affecting league
    if (amount > 0 && u.group_id) {
      const groupBonus = amount <= 5 ? 1 : 5;
      await q.run('UPDATE groups SET group_points = group_points + ? WHERE id = ?', groupBonus, u.group_id);
    }

    await q.audit(req.user.id, req.user.full_name, 'تعديل نقاط', `تعديل نقاط المشارك ${u.full_name} (${reason})`, String(prev), String(next));
    return res.json({ message: 'تم تحديث نقاط المشارك', previous: prev, current: next });
  }

  if (targetType === 'group') {
    const g = await q.get('SELECT * FROM groups WHERE id = ?', targetId);
    if (!g) return res.status(404).json({ error: 'المجموعة غير موجودة' });

    const col = pointCategory === 'league' ? 'league_points' : pointCategory === 'cultural' ? 'cultural_points' : 'group_points';
    const prev = g[col];
    const next = Math.max(0, prev + amount);
    await q.run(`UPDATE groups SET ${col} = ? WHERE id = ?`, next, targetId);
    await q.audit(req.user.id, req.user.full_name, 'تعديل نقاط', `تعديل ${col} لمجموعة ${g.name} (${reason})`, String(prev), String(next));
    return res.json({ message: 'تم تحديث نقاط المجموعة', previous: prev, current: next });
  }

  res.status(400).json({ error: 'نوع الهدف غير صالح' });
});

app.post('/api/social-award/:participantId', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const u = await q.get("SELECT * FROM users WHERE id = ? AND role = 'participant'", req.params.participantId);
  if (!u) return res.status(404).json({ error: 'المشارك غير موجود' });

  await q.run('UPDATE users SET individual_points = individual_points + 10, activity_points = activity_points + 10 WHERE id = ?', u.id);
  if (u.group_id) {
    await q.run('UPDATE groups SET group_points = group_points + 5 WHERE id = ?', u.group_id);
  }
  await q.audit(req.user.id, req.user.full_name, 'نقاط الاجتماعي', `منح ${u.full_name} (+10 فردي${u.group_id ? ' و +5 للمجموعة' : ''})`);
  res.json({ message: `تمت إضافة 10 نقاط لـ ${u.full_name}${u.group_id ? ' و 5 نقاط لمجموعته' : ''}` });
});

// ==================== TASKS ====================
app.get('/api/tasks', authenticate, async (req, res) => {
  const tasks = await q.all(`
    SELECT t.*, u.full_name as creator_name, g.name as target_group_name,
           (SELECT COUNT(*) FROM task_submissions ts WHERE ts.task_id = t.id) as submissions_count
    FROM tasks t
    LEFT JOIN users u ON t.created_by = u.id
    LEFT JOIN groups g ON t.target_group_id = g.id
    ORDER BY t.created_at DESC
  `);

  if (req.user.role === 'participant') {
    const mySubs = await q.all('SELECT * FROM task_submissions WHERE participant_id = ?', req.user.id);
    const subMap = new Map(mySubs.map(s => [s.task_id, s]));
    const filtered = tasks.filter(t =>
      t.target_audience === 'all' ||
      (t.target_audience === 'group' && t.target_group_id === req.user.group_id) ||
      (t.target_audience === 'participant' && t.target_participant_id === req.user.id)
    ).map(t => ({ ...t, my_submission: subMap.get(t.id) || null }));
    return res.json(filtered);
  }
  res.json(tasks);
});

app.post('/api/tasks', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { title, description, due_at, task_type, points, target_audience, target_group_id, target_participant_id, attachment_url } = req.body;
  if (!title || !task_type) return res.status(400).json({ error: 'عنوان المهمة ونوعها مطلوبان' });

  const info = await q.run(`
    INSERT INTO tasks (title, description, created_by, due_at, task_type, points, target_audience, target_group_id, target_participant_id, attachment_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, 
    title.trim(), description || '', req.user.id, due_at || null, task_type,
    Number(points) || 10, target_audience || 'all', target_group_id || null, target_participant_id || null, attachment_url || null
  );

  await q.audit(req.user.id, req.user.full_name, 'إضافة مهمة', `إنشاء مهمة جديدة: ${title.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تم إنشاء المهمة بنجاح' });
});

app.delete('/api/tasks/:id', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const t = await q.get('SELECT title FROM tasks WHERE id = ?', req.params.id);
  if (!t) return res.status(404).json({ error: 'المهمة غير موجودة' });
  await q.run('DELETE FROM tasks WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف مهمة', `تم حذف المهمة: ${t.title}`);
  res.json({ message: 'تم حذف المهمة بنجاح' });
});

app.post('/api/tasks/:id/submit', authenticate, requireRole('participant'), async (req, res) => {
  const { answer_text, attachment_url } = req.body;
  const task = await q.get('SELECT * FROM tasks WHERE id = ?', req.params.id);
  if (!task) return res.status(404).json({ error: 'المهمة غير موجودة' });

  await q.run(`
    INSERT INTO task_submissions (task_id, participant_id, answer_text, attachment_url, status)
    VALUES (?, ?, ?, ?, 'تم التسليم')
    ON CONFLICT(task_id, participant_id) DO UPDATE SET
      answer_text = excluded.answer_text,
      attachment_url = COALESCE(excluded.attachment_url, task_submissions.attachment_url),
      status = 'تم التسليم',
      submitted_at = CURRENT_TIMESTAMP
  `, req.params.id, req.user.id, answer_text || '', attachment_url || null);

  await q.audit(req.user.id, req.user.full_name, 'تسليم مهمة', `تسليم إجابة المهمة: ${task.title}`);
  res.json({ message: 'تم تسليم المهمة بنجاح' });
});

app.get('/api/tasks/:id/submissions', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const rows = await q.all(`
    SELECT ts.*, u.full_name as participant_name, g.name as group_name
    FROM task_submissions ts
    JOIN users u ON ts.participant_id = u.id
    LEFT JOIN groups g ON u.group_id = g.id
    WHERE ts.task_id = ?
    ORDER BY ts.submitted_at DESC
  `, req.params.id);
  res.json(rows);
});

app.put('/api/submissions/:id/review', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { status, points_awarded, reviewer_notes } = req.body;
  const sub = await q.get(`
    SELECT ts.*, u.full_name as participant_name, t.title as task_title
    FROM task_submissions ts
    JOIN users u ON ts.participant_id = u.id
    JOIN tasks t ON ts.task_id = t.id
    WHERE ts.id = ?
  `, req.params.id);
  if (!sub) return res.status(404).json({ error: 'التسليم غير موجود' });

  const awarded = Number(points_awarded) || 0;
  const diff = awarded - (sub.points_awarded || 0);

  await q.run(`
    UPDATE task_submissions SET status = ?, points_awarded = ?, reviewer_notes = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `, status, awarded, reviewer_notes || '', req.user.id, req.params.id);

  if (diff !== 0) {
    await q.get('UPDATE users SET individual_points = MAX(0, individual_points + ?), task_points = MAX(0, task_points + ?) WHERE id = ?')
      .run(diff, diff, sub.participant_id);
  }

  // Bonus: if participant gets >= 7 in a task (when approved), their group earns +3 points
  if (status === 'مقبولة' && awarded >= 7) {
    const pUser = db.prepare('SELECT group_id FROM users WHERE id = ?', sub.participant_id);
    if (pUser?.group_id) {
      await q.run('UPDATE groups SET group_points = group_points + 3 WHERE id = ?', pUser.group_id);
    }
  }

  await q.audit(req.user.id, req.user.full_name, 'اعتماد تسليم', `تقييم تسليم ${sub.participant_name} لمهمة "${sub.task_title}" (${status} - ${awarded} نقطة)`);
  res.json({ message: 'تم حفظ التقييم بنجاح' });
});

// ==================== TRIPS ====================
app.get('/api/trips', authenticate, async (req, res) => {
  let sql = `
    SELECT tr.*, u.full_name as creator_name,
           (SELECT COUNT(*) FROM trip_registrations r WHERE r.trip_id = tr.id) as registered_count
    FROM trips tr LEFT JOIN users u ON tr.created_by = u.id
  `;
  if (req.user.role === 'participant') {
    sql += " WHERE tr.status IN ('منشورة', 'التسجيل مفتوح', 'التسجيل مغلق', 'مكتملة')";
  }
  sql += ' ORDER BY tr.created_at DESC';
  const trips = db.prepare(sql).all();

  if (req.user.role === 'participant') {
    const myRegs = await q.all('SELECT * FROM trip_registrations WHERE participant_id = ?', req.user.id);
    const regMap = new Map(myRegs.map(r => [r.trip_id, r]));
    return res.json(trips.map(t => ({ ...t, my_registration: regMap.get(t.id) || null })));
  }
  res.json(trips);
});

app.post('/api/trips', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { title, description, image_url, trip_date, departure_time, return_time, location, map_url, fees, seats_total, registration_deadline, conditions, instructions, publish_at, status } = req.body;
  if (!title || !trip_date || !location || fees === undefined || fees === '') {
    return res.status(400).json({ error: 'اسم الرحلة والتاريخ والموقع والرسوم مطلوبة لاعتماد الرحلة' });
  }

  const info = await q.run(`
    INSERT INTO trips (title, description, image_url, trip_date, departure_time, return_time, location, map_url, fees, seats_total, registration_deadline, conditions, instructions, publish_at, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, 
    title.trim(), description || '', image_url || null, trip_date || '', departure_time || '', return_time || '',
    location || '', map_url || '', Number(fees) || 0, Number(seats_total) || 30, registration_deadline || '',
    conditions || '', instructions || '', publish_at || new Date().toISOString().slice(0, 19).replace('T', ' '),
    status || 'التسجيل مفتوح', req.user.id
  );

  await q.audit(req.user.id, req.user.full_name, 'إنشاء رحلة', `تم إنشاء رحلة: ${title.trim()} (${status || 'التسجيل مفتوح'})`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تم حفظ الرحلة بنجاح' });
});

app.delete('/api/trips/:id', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const t = await q.get('SELECT title FROM trips WHERE id = ?', req.params.id);
  if (!t) return res.status(404).json({ error: 'الرحلة غير موجودة' });
  await q.run('DELETE FROM trips WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف رحلة', `تم حذف رحلة: ${t.title}`);
  res.json({ message: 'تم حذف الرحلة' });
});

app.put('/api/trips/:id/toggle-status', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const t = await q.get('SELECT status, title FROM trips WHERE id = ?', req.params.id);
  if (!t) return res.status(404).json({ error: 'الرحلة غير موجودة' });
  const nextStatus = t.status === 'التسجيل مغلق' ? 'التسجيل مفتوح' : 'التسجيل مغلق';
  await q.run('UPDATE trips SET status = ? WHERE id = ?', nextStatus, req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'تحديث حالة رحلة', `تغيير حالة رحلة "${t.title}" إلى ${nextStatus}`);
  res.json({ status: nextStatus });
});

app.post('/api/trips/:id/register', authenticate, requireRole('participant'), async (req, res) => {
  const { contact_phone, guardian_name, guardian_phone, guardian_choice, approval_file_url } = req.body;
  if (!guardian_name || !guardian_phone) {
    return res.status(400).json({ error: 'بيانات ولي الأمر مطلوبة' });
  }
  const trip = await q.get('SELECT * FROM trips WHERE id = ?', req.params.id);
  if (!trip) return res.status(404).json({ error: 'الرحلة غير موجودة' });
  if (trip.status === 'التسجيل مغلق') return res.status(400).json({ error: 'التسجيل مغلق لهذه الرحلة' });

  const approval = guardian_choice === 'غير موافق' ? 'غير موافق' : 'موافق';

  await q.run(`
    INSERT INTO trip_registrations (trip_id, participant_id, contact_phone, guardian_name, guardian_phone, guardian_approval, approval_file_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(trip_id, participant_id) DO UPDATE SET
      contact_phone = excluded.contact_phone,
      guardian_name = excluded.guardian_name,
      guardian_phone = excluded.guardian_phone,
      guardian_approval = excluded.guardian_approval,
      approval_file_url = COALESCE(excluded.approval_file_url, trip_registrations.approval_file_url)
  `, req.params.id, req.user.id, contact_phone || '', guardian_name, guardian_phone, approval, approval_file_url || null);

  await q.audit(req.user.id, req.user.full_name, 'تسجيل رحلة', `تسجيل في رحلة: ${trip.title} (${approval})`);
  res.json({ message: 'شكراً على تسجيلك' });
});

app.get('/api/trips/:id/registrations', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const regs = await q.all(`
    SELECT r.*, u.full_name as participant_name, g.name as group_name
    FROM trip_registrations r
    JOIN users u ON r.participant_id = u.id
    LEFT JOIN groups g ON u.group_id = g.id
    WHERE r.trip_id = ?
    ORDER BY r.created_at DESC
  `, req.params.id);
  res.json(regs);
});

app.put('/api/trip-registrations/:id/approval', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { guardian_approval } = req.body;
  await q.run('UPDATE trip_registrations SET guardian_approval = ? WHERE id = ?', guardian_approval, req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'موافقة رحلة', `تحديث حالة موافقة ولي الأمر إلى: ${guardian_approval}`);
  res.json({ message: 'تم تحديث حالة الموافقة' });
});

// ==================== ATTENDANCE ====================
app.get('/api/attendance/sessions', authenticate, async (req, res) => {
  const sessions = await q.all(`
    SELECT s.*, u.full_name as creator_name
    FROM attendance_sessions s LEFT JOIN users u ON s.created_by = u.id
    ORDER BY s.session_date DESC, s.id DESC
  `);
  res.json(sessions);
});

app.post('/api/attendance/sessions', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { title, session_date, points_value } = req.body;
  if (!title || !session_date) return res.status(400).json({ error: 'عنوان اللقاء وتاريخه مطلوبان' });

  const info = await q.all('INSERT INTO attendance_sessions (title, session_date, points_value, created_by) VALUES (?, ?, ?, ?)')
    .run(title.trim(), session_date, Number(points_value) || 10, req.user.id);

  // Initialize records for all active participants
  const participants = db.prepare("SELECT id FROM users WHERE role = 'participant' AND is_active = 1");
  const ins = await q.get('INSERT OR IGNORE INTO attendance_records (session_id, participant_id) VALUES (?, ?)');
  participants.forEach(p => ins.run(info.lastInsertRowid, p.id));

  await q.audit(req.user.id, req.user.full_name, 'إنشاء لقاء حضور', `إنشاء سجل حضور: ${title.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تم إنشاء سجل الحضور' });
});

app.delete('/api/attendance/sessions/:id', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const s = db.prepare('SELECT title FROM attendance_sessions WHERE id = ?', req.params.id);
  if (!s) return res.status(404).json({ error: 'اللقاء غير موجود' });
  await q.run('DELETE FROM attendance_sessions WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'حذف لقاء حضور', `تم حذف لقاء: ${s.title}`);
  res.json({ message: 'تم حذف اللقاء' });
});

app.get('/api/attendance/sessions/:id/records', authenticate, async (req, res) => {
  let sql = `
    SELECT ar.*, u.full_name as participant_name, u.group_id, g.name as group_name, rec.full_name as recorded_by_name
    FROM attendance_records ar
    JOIN users u ON ar.participant_id = u.id
    LEFT JOIN groups g ON u.group_id = g.id
    LEFT JOIN users rec ON ar.recorded_by = rec.id
    WHERE ar.session_id = ?
  `;
  const params = [req.params.id];
  if (req.user.role === 'participant' && (req.user.group_role === 'leader' || req.user.group_role === 'deputy')) {
    sql += ' AND u.group_id = ?';
    params.push(req.user.group_id);
  } else if (req.user.role === 'participant') {
    sql += ' AND ar.participant_id = ?';
    params.push(req.user.id);
  }
  sql += ' ORDER BY u.full_name ASC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/attendance/sessions/:id/pre-status', authenticate, requireRole('participant'), async (req, res) => {
  const { pre_status } = req.body;
  await q.run(`
    INSERT INTO attendance_records (session_id, participant_id, pre_status)
    VALUES (?, ?, ?)
    ON CONFLICT(session_id, participant_id) DO UPDATE SET pre_status = excluded.pre_status, updated_at = CURRENT_TIMESTAMP
  `, req.params.id, req.user.id, pre_status);
  res.json({ message: 'تم تسجيل حالة الحضور المسبقة' });
});

app.post('/api/attendance/sessions/:id/record', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { participant_id, actual_status, notes } = req.body;
  await q.run(`
    UPDATE attendance_records SET actual_status = ?, recorded_by = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE session_id = ? AND participant_id = ?
  `, actual_status, req.user.id, notes || '', req.params.id, participant_id);
  res.json({ message: 'تم تسجيل الحضور' });
});

app.post('/api/attendance/sessions/:id/approve', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const session = await q.get('SELECT * FROM attendance_sessions WHERE id = ?', req.params.id);
  if (!session) return res.status(404).json({ error: 'اللقاء غير موجود' });
  if (session.is_approved) return res.status(400).json({ error: 'تم اعتماد هذا اللقاء مسبقاً' });

  const records = await q.all('SELECT * FROM attendance_records WHERE session_id = ?', req.params.id);
  records.forEach(async r => {
    if (r.actual_status === 'حاضر') {
      await q.run('UPDATE attendance_records SET points_awarded = ? WHERE id = ?', session.points_value, r.id);
      await q.run('UPDATE users SET individual_points = individual_points + ?, attendance_points = attendance_points + ? WHERE id = ?')
        .run(session.points_value, session.points_value, r.participant_id);
    }
  });

  db.prepare('UPDATE attendance_sessions SET is_approved = 1 WHERE id = ?', req.params.id);
  await q.audit(req.user.id, req.user.full_name, 'اعتماد حضور', `اعتماد سجل حضور لقاء: ${session.title}`);
  res.json({ message: 'تم اعتماد الحضور وإضافة النقاط بنجاح' });
});

// ==================== CULTURAL COMPETITIONS ====================
app.get('/api/cultural-competitions', authenticate, async (req, res) => {
  const rows = await q.all('SELECT * FROM cultural_competitions ORDER BY created_at DESC');
  res.json(rows.map(r => ({ ...r, results: JSON.parse(r.results_json || '[]') })));
});

app.post('/api/cultural-competitions', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { title, description, competition_date, results } = req.body;
  if (!title) return res.status(400).json({ error: 'عنوان المنافسة مطلوب' });

  const info = await q.run(`
    INSERT INTO cultural_competitions (title, description, competition_date, results_json, created_by)
    VALUES (?, ?, ?, ?, ?)
  `, title.trim(), description || '', competition_date || '', JSON.stringify(results || []), req.user.id);

  await q.audit(req.user.id, req.user.full_name, 'منافسة ثقافية', `إضافة منافسة ثقافية: ${title.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تمت إضافة المنافسة' });
});

// ==================== ANNOUNCEMENTS ====================
app.get('/api/announcements', authenticate, async (req, res) => {
  const rows = await q.all(`
    SELECT a.*, u.full_name as creator_name
    FROM announcements a LEFT JOIN users u ON a.created_by = u.id
    ORDER BY a.created_at DESC
  `);
  res.json(rows);
});

app.post('/api/announcements', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  const { title, content, category, image_url } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'العنوان والمحتوى مطلوبان' });
  const info = await q.run('INSERT INTO announcements (title, content, category, image_url, created_by) VALUES (?, ?, ?, ?, ?)')
    .run(title.trim(), content.trim(), category || 'أخبار', image_url || null, req.user.id);
  await q.audit(req.user.id, req.user.full_name, 'نشر إعلان', `نشر إعلان: ${title.trim()}`);
  res.status(201).json({ id: info.lastInsertRowid, message: 'تم نشر الإعلان بنجاح' });
});

app.delete('/api/announcements/:id', authenticate, requireRole('super_admin', 'supervisor'), async (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?', req.params.id);
  res.json({ message: 'تم حذف الإعلان' });
});

// ==================== MESSAGES / CHAT ====================
app.get('/api/messages/contacts', authenticate, async (req, res) => {
  const contacts = await q.all("SELECT id, full_name, role FROM users WHERE id != ? AND is_active = 1 ORDER BY role ASC, full_name ASC", req.user.id);
  const enriched = await Promise.all(contacts.map(async c => {
    const unread = await q.get('SELECT COUNT(*) as cnt FROM messages WHERE sender_id = ? AND receiver_id = ? AND is_read = 0', c.id, req.user.id).cnt;
    return { ...c, unread_count: unread };
  }));
  res.json(enriched);
});

app.get('/api/group-chat/:groupId', authenticate, async (req, res) => {
  const msgs = await q.all(`
    SELECT gm.*, u.full_name as sender_name
    FROM group_messages gm JOIN users u ON gm.sender_id = u.id
    WHERE gm.group_id = ?
    ORDER BY gm.created_at ASC
  `, req.params.groupId);
  res.json(msgs);
});

app.post('/api/group-chat/:groupId', authenticate, async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'الرسالة مطلوبة' });
  const info = await q.get('INSERT INTO group_messages (group_id, sender_id, content) VALUES (?, ?, ?)')
    .run(Number(req.params.groupId), req.user.id, content.trim());
  res.status(201).json({ id: info.lastInsertRowid });
});

app.put('/api/group-chat/msg/:id', authenticate, async (req, res) => {
  const { content } = req.body;
  const m = db.prepare('SELECT * FROM group_messages WHERE id = ?', req.params.id);
  if (!m) return res.status(404).json({ error: 'الرسالة غير موجودة' });
  if (m.sender_id !== req.user.id && req.user.role !== 'super_admin') return res.status(403).json({ error: 'غير مصرح' });
  await q.run('UPDATE group_messages SET content = ? WHERE id = ?', content, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/group-chat/msg/:id', authenticate, async (req, res) => {
  const m = await q.get('SELECT * FROM group_messages WHERE id = ?', req.params.id);
  if (!m) return res.status(404).json({ error: 'الرسالة غير موجودة' });
  if (m.sender_id !== req.user.id && req.user.role !== 'super_admin') return res.status(403).json({ error: 'غير مصرح' });
  await q.run('DELETE FROM group_messages WHERE id = ?', req.params.id);
  res.json({ ok: true });
});

app.put('/api/messages/msg/:id', authenticate, async (req, res) => {
  const { content } = req.body;
  const m = await q.get('SELECT * FROM messages WHERE id = ?', req.params.id);
  if (!m) return res.status(404).json({ error: 'الرسالة غير موجودة' });
  if (m.sender_id !== req.user.id && req.user.role !== 'super_admin') return res.status(403).json({ error: 'غير مصرح' });
  await q.run('UPDATE messages SET content = ? WHERE id = ?', content, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/messages/msg/:id', authenticate, async (req, res) => {
  const m = await q.get('SELECT * FROM messages WHERE id = ?', req.params.id);
  if (!m) return res.status(404).json({ error: 'الرسالة غير موجودة' });
  if (m.sender_id !== req.user.id && req.user.role !== 'super_admin') return res.status(403).json({ error: 'غير مصرح' });
  await q.run('DELETE FROM messages WHERE id = ?', req.params.id);
  res.json({ ok: true });
});

app.get('/api/messages/:peerId', authenticate, async (req, res) => {
  const peerId = Number(req.params.peerId);
  await q.run('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?', peerId, req.user.id);
  const msgs = await q.all(`
    SELECT m.*, s.full_name as sender_name
    FROM messages m JOIN users s ON m.sender_id = s.id
    WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
    ORDER BY m.created_at ASC
  `, req.user.id, peerId, peerId, req.user.id);
  res.json(msgs);
});

app.post('/api/messages', authenticate, async (req, res) => {
  const { receiver_id, content, attachment_url } = req.body;
  if (!receiver_id || (!content && !attachment_url)) {
    return res.status(400).json({ error: 'المستلم والمحتوى مطلوبان' });
  }
  const info = await q.all('INSERT INTO messages (sender_id, receiver_id, content, attachment_url) VALUES (?, ?, ?, ?)')
    .run(req.user.id, Number(receiver_id), content || '', attachment_url || null);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.get('/api/messages/admin/all', authenticate, requireRole('super_admin'), async (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, s.full_name as sender_name, r.full_name as receiver_name
    FROM messages m
    JOIN users s ON m.sender_id = s.id
    JOIN users r ON m.receiver_id = r.id
    ORDER BY m.created_at DESC LIMIT 200
  `);
  res.json(rows);
});

app.get('/api/group-chat/admin/all', authenticate, requireRole('super_admin'), async (req, res) => {
  const rows = await q.all(`
    SELECT gm.*, u.full_name as sender_name, g.name as group_name
    FROM group_messages gm
    JOIN users u ON gm.sender_id = u.id
    JOIN groups g ON gm.group_id = g.id
    ORDER BY gm.created_at DESC LIMIT 200
  `);
  res.json(rows);
});

// ==================== AUDIT LOGS & SETTINGS ====================
app.get('/api/audit-logs', authenticate, requireRole('super_admin'), async (req, res) => {
  const logs = await q.all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200');
  res.json(logs);
});

app.get('/api/settings', authenticate, async (req, res) => {
  const rows = await q.all('SELECT * FROM settings');
  const obj = {};
  rows.forEach(r => { obj[r.key] = r.value; });
  res.json(obj);
});

app.put('/api/settings', authenticate, requireRole('super_admin'), async (req, res) => {
  const upsert = await q.all('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  Object.entries(req.body).forEach(([k, v]) => upsert.run(k, String(v)));
  await q.audit(req.user.id, req.user.full_name, 'تعديل الإعدادات', 'تحديث إعدادات المنصة والموسم');
  res.json({ message: 'تم حفظ الإعدادات' });
});

// ==================== MEDIA (TWITTER-LIKE FEED) ====================
app.get('/api/media', authenticate, async (req, res) => {
  const posts = db.prepare(`
    SELECT mp.*, u.full_name as author_name, u.role as author_role
    FROM media_posts mp JOIN users u ON mp.author_id = u.id
    ORDER BY mp.created_at DESC LIMIT 100
  `);
  const commentsStmt = await q.run(`
    SELECT mc.*, u.full_name as author_name
    FROM media_comments mc JOIN users u ON mc.author_id = u.id
    WHERE mc.post_id = ? ORDER BY mc.created_at ASC
  `);
  res.json(posts.map(p => ({ ...p, comments: commentsStmt.all(p.id) })));
});

app.post('/api/media', authenticate, async (req, res) => {
  const { content, hashtags, image_url } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'المحتوى مطلوب' });
  const info = db.prepare('INSERT INTO media_posts (author_id, content, hashtags, image_url) VALUES (?, ?, ?, ?)')
    .run(req.user.id, content.trim(), hashtags || '', image_url || null);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.post('/api/media/:id/like', authenticate, async (req, res) => {
  db.prepare('UPDATE media_posts SET likes_count = likes_count + 1 WHERE id = ?', req.params.id);
  res.json({ ok: true });
});

app.post('/api/media/:id/comment', authenticate, async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'التعليق مطلوب' });
  await q.get('INSERT INTO media_comments (post_id, author_id, content) VALUES (?, ?, ?)')
    .run(req.params.id, req.user.id, content.trim());
  res.status(201).json({ ok: true });
});

app.delete('/api/media/:id', authenticate, async (req, res) => {
  const p = db.prepare('SELECT author_id FROM media_posts WHERE id = ?', req.params.id);
  if (!p) return res.status(404).json({ error: 'المنشور غير موجود' });
  if (p.author_id !== req.user.id && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'غير مصرح بحذف هذا المنشور' });
  }
  await q.run('DELETE FROM media_posts WHERE id = ?', req.params.id);
  res.json({ ok: true });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Namaa Al-Qiyam Server running on http://localhost:${PORT}`);
  });
}

export default app;

