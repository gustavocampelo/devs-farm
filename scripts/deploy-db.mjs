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
  const care = process.argv.includes('--care');
  const workshop = process.argv.includes('--workshop');
  const bounds = process.argv.includes('--bounds');
  const haven = process.argv.includes('--haven');
  const upgrade =
    workshop || bounds || haven || care || process.argv.includes('--valley');
  const prev = await client.query(
    "select to_regnamespace('farm') is not null or to_regprocedure('public.bootstrap(uuid,bigint)') is not null or to_regprocedure('public.sync_commands(uuid,bigint,jsonb)') is not null as occupied",
  );
  if (prev.rows[0].occupied !== upgrade)
    throw Error('Objetos existentes, revisar antes de mudar.');
  await client.query('begin');
  if (care) {
    const { rows } = await client.query(
      "select to_regprocedure('farm.apply_base(jsonb,jsonb,bigint,jsonb)') is not null as ready, farm.content()->'catalog' ? 'duck' as done",
    );
    if (!rows[0].ready || rows[0].done)
      throw Error('Versão de origem incompatível');
  }
  for (const file of readdirSync('supabase/migrations')
    .sort()
    .filter((name) =>
      workshop
        ? name.startsWith('20261217')
        : bounds
          ? name === '202612160003_bounds.sql'
          : haven
            ? name.startsWith('20261216')
            : care
              ? name.startsWith('20261215')
              : !upgrade ||
                name.startsWith('202612140003_') ||
                name.startsWith('202612140004_') ||
                name.startsWith('20261215'),
    ))
    await client.query(readFileSync('supabase/migrations/' + file, 'utf8'));
  console.log(
    (
      await client.query(
        "select has_function_privilege('anon','public.bootstrap(uuid,bigint)','EXECUTE') as anon,has_function_privilege('authenticated','public.sync_commands(uuid,bigint,jsonb)','EXECUTE') as authenticated,has_table_privilege('authenticated','farm.player_state','UPDATE') as direct",
      )
    ).rows,
  );
  if (care) {
    const { rows } = await client.query(
      "select farm.content()->'catalog' ?& array['goat','rabbit','duck'] as catalog, position('movePlot' in pg_get_functiondef('farm.apply(jsonb,jsonb,bigint,jsonb)'::regprocedure))>0 as plots",
    );
    if (!rows[0].catalog || !rows[0].plots) throw Error('Migração incompleta');
    console.log(rows);
  }
  if (haven) {
    const { rows } = await client.query(
      "select farm.content()->'catalog' ?& array['horse','cattle','donkey','aviary'] and to_regprocedure('farm.apply_field(jsonb,jsonb,bigint,jsonb)') is not null as complete",
    );
    if (!rows[0].complete) throw Error('Migração de interiores incompleta');
  }
  if (workshop) {
    const { rows } = await client.query(
      "select count(*)=60 and position('farm.bump(s,''inventory'',k' in pg_get_functiondef('farm.apply(jsonb,jsonb,bigint,jsonb)'::regprocedure))>0 as complete from jsonb_each(farm.content()->'catalog') where value->>'category'='furniture'",
    );
    if (!rows[0].complete)
      throw Error('Catálogo ou regras de decoração incompletos');
  }
  await client.query('commit');
  console.log('Migração aplicada');
} catch (e) {
  console.error(e.code, e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
