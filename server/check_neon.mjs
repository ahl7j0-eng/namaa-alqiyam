import pgDb, { get, all, initNeonDatabase } from '../server/pg-db.js';

async function main() {
  await initNeonDatabase();
  const p = await get("SELECT COUNT(*)::int as c FROM users WHERE role = 'participant'");
  const g = await all('SELECT name FROM groups');
  console.log('PARTICIPANTS:', p.c);
  console.log('GROUPS:', g.map(x => x.name));
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });

