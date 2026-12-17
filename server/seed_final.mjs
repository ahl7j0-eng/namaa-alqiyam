import bcrypt from 'bcryptjs';
import pool from './pg-db.js';

const participantsList = [
  ['حسان محمد المرغلاني', 'العدل'],
  ['حمزة عبدالرحمن شرف', 'العدل'],
  ['عبدالعزيز ياسر الحربي', 'الصدق'],
  ['حمزة محمد البخاري', 'العدل'],
  ['سيد محمد حذيفه سيد', 'الأمانة'],
  ['عبدالعزيز عيسى الحاج', 'العدل'],
  ['سفيان أنور عزي المحوري', 'الصدق'],
  ['عبدالرحمن عبدالله الموسى', 'الصدق'],
  ['احمد عيسى الحاج', 'الأمانة'],
  ['مويد عصام محمد', 'الأمانة'],
  ['عماد رائد الجهني', 'الصدق'],
  ['حازم خضر الهوساوي', 'الصدق'],
  ['أحمد عبدالقادر العلواني', 'الأمانة'],
  ['عمر محمد رحيله', 'الصدق'],
  ['معاذ محمد الينبعاوي', 'العدل'],
  ['محمد سيد عبد الله', 'العدل'],
  ['يوسف الامين يوسف', 'الأمانة'],
  ['أحمد عبدالشكور عبدالله العاقل', 'الصدق'],
  ['محمد سالم خريشي', 'الصدق'],
  ['عبدالعزيز عبدالله علي', 'العدل'],
  ['تركي احمد الطريقي', 'الأمانة']
];

const letters = 'abcdefghjkmnpqrstuvwxyz';
function genPass() {
  return (
    letters[Math.floor(Math.random() * letters.length)] +
    letters[Math.floor(Math.random() * letters.length)] +
    Math.floor(1000 + Math.random() * 9000)
  );
}

async function main() {
  // Clear old participants, supervisors, and messages
  await pool.query("DELETE FROM messages");
  await pool.query("DELETE FROM group_messages");
  await pool.query("DELETE FROM users WHERE role IN ('participant', 'supervisor')");

  // Ensure the 3 groups exist and get their IDs
  const groupMap = {};
  for (const [name, color] of [['العدل', '#0f766e'], ['الصدق', '#1d4ed8'], ['الأمانة', '#b45309']]) {
    await pool.query('INSERT INTO groups (name, color) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, color]);
    const res = await pool.query('SELECT id FROM groups WHERE name = $1', [name]);
    groupMap[name] = res.rows[0].id;
  }

  // Insert 2 supervisors
  const sups = [
    ['الأستاذ عبدالله', 'abdullah', genPass()],
    ['الأستاذ مجتبى', 'mujtaba', genPass()]
  ];
  for (const [fullName, uname, pass] of sups) {
    const hash = bcrypt.hashSync(pass, 10);
    await pool.query(
      "INSERT INTO users (role, full_name, username, password_hash, access_code_hash, access_code_plain, permissions, is_active) VALUES ('supervisor', $1, $2, $3, $3, $4, '{\"tasks\":true,\"trips\":true,\"attendance\":true,\"points\":true}', 1)",
      [fullName, uname, hash, pass]
    );
    console.log(`SUPERVISOR | ${fullName} | ${uname} | ${pass}`);
  }

  // Insert 21 participants with their groups
  for (let i = 0; i < participantsList.length; i++) {
    const [fullName, groupName] = participantsList[i];
    const uname = `n${i + 1}`;
    const pass = genPass();
    const hash = bcrypt.hashSync(pass, 10);
    await pool.query(
      "INSERT INTO users (role, full_name, username, password_hash, access_code_plain, group_id, group_role, is_active) VALUES ('participant', $1, $2, $3, $4, $5, 'member', 1)",
      [fullName, uname, hash, pass, groupMap[groupName]]
    );
    console.log(`PARTICIPANT | ${fullName} | ${groupName} | ${uname} | ${pass}`);
  }

  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
