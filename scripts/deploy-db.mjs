import pg from 'pg';
import { readFileSync, readdirSync } from 'node:fs';
const host = 'db.lupewunywrtkgfkxjfye.supabase.co';
const password = await new Promise((resolve) => {
  if (!process.stdin.isTTY) throw Error('Terminal interativo necessário');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  let buffer = '';
  process.stdout.write('Senha local (oculta)\n');
  process.stdin.on('data', (chunk) => {
    buffer += chunk.toString();
    if (/[\r\n]/.test(buffer)) {
      process.stdin.pause();
      process.stdin.setRawMode(false);
      resolve(buffer.trim());
    }
  });
});
const client = new pg.Client({
  host,
  user: 'postgres',
  database: 'postgres',
  password,
  connectionTimeoutMillis: 12000,
  ssl: { ca: readFileSync(process.argv[2], 'utf8'), rejectUnauthorized: true },
});
try {
  await client.connect();
  const upgrade = process.argv.includes('--valley');
  const prev = await client.query(
    "select to_regnamespace('farm') is not null or to_regprocedure('public.bootstrap(uuid,bigint)') is not null or to_regprocedure('public.sync_commands(uuid,bigint,jsonb)') is not null as occupied",
  );
  if (prev.rows[0].occupied !== upgrade)
    throw Error('Objetos existentes, revisar antes de mudar.');
  await client.query('begin');
  for (const file of readdirSync('supabase/migrations')
    .sort()
    .filter(
      (name) =>
        !upgrade ||
        name.startsWith('202612140003_') ||
        name.startsWith('202612140004_'),
    ))
    await client.query(readFileSync('supabase/migrations/' + file, 'utf8'));
  console.log(
    (
      await client.query(
        "select has_function_privilege('anon','public.bootstrap(uuid,bigint)','EXECUTE') as anon,has_function_privilege('authenticated','public.sync_commands(uuid,bigint,jsonb)','EXECUTE') as authenticated,has_table_privilege('authenticated','farm.player_state','UPDATE') as direct",
      )
    ).rows,
  );
  await client.query('commit');
  console.log('Migração aplicada');
} catch (e) {
  console.error(e.code, e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
