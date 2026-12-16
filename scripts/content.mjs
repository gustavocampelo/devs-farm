import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const load = (path) => server.ssrLoadModule('/src/' + path + '.ts');
  const { fresh, blocked } = await load('domain/engine');
  const { catalog, quests, expansions, productions } =
    await load('content/catalog');
  const { cultures } = await load('content/cultures');
  const { levels } = await load('content/levels');
  const { recipes, rooms } = await load('domain/haven');
  const initial = fresh('', 0);
  const index = (items) =>
    Object.fromEntries(items.map((item) => [item.id, item]));
  const content = {
    initial,
    recipes: Object.fromEntries(recipes.map((d) => [d.crop, d.energy])),
    rooms,
    blocked: [...blocked(initial)],
    catalog: index(catalog),
    quests: index(quests),
    expansions,
    productions,
    cultures: index(cultures),
    levels,
  };
  writeFileSync(
    'supabase/migrations/202612170001_content.sql',
    `create schema if not exists farm;
revoke all on schema farm from public, anon, authenticated;
create or replace function farm.content() returns jsonb language sql immutable set search_path='' as $body$ select $data$${JSON.stringify(content)}$data$::jsonb $body$;
`,
  );
} finally {
  await server.close();
}
