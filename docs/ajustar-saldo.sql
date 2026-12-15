-- Devs Farm • Somente no SQL Editor do projeto, com acesso administrativo.
-- Execute apenas a consulta abaixo primeiro. Troque o endereço de exemplo.
select u.id as uid, s.state->>'name' as jogador, s.state->>'farmName' as fazenda,
       s.state->>'coins' as moedas, s.state->>'crystals' as cristais,
       s.state->>'revision' as revisao, s.updated_at
from auth.users u
join farm.player_state s on s.user_id = u.id
where lower(u.email) = lower('jogador@example.com');

-- Peça ao jogador que sincronize e feche o jogo antes do ajuste.
-- Substitua os quatro valores do bloco VALUES. As quantias são saldos finais.
-- O UID de exemplo e a revisão negativa não alteram nenhuma conta.
-- Se nenhuma linha for retornada, consulte a conta novamente.
with pedido(uid, revisao, moedas, cristais) as (
  values ('00000000-0000-0000-0000-000000000000'::uuid, -1::bigint, 1000::bigint, 20::bigint)
), alvo as (
  select s.user_id, s.state, p.moedas, p.cristais
  from farm.player_state s join pedido p on p.uid = s.user_id
  where (s.state->>'revision')::bigint = p.revisao
    and p.moedas between 0 and 9007199254740991
    and p.cristais between 0 and 9007199254740991
  for update of s
), alterado as (
  update farm.player_state s
  set state = s.state || jsonb_build_object(
    'coins', a.moedas, 'crystals', a.cristais,
    'revision', (a.state->>'revision')::bigint + 1,
    'adminRevision', (a.state->>'adminRevision')::bigint + 1
  ), updated_at = now()
  from alvo a where s.user_id = a.user_id
  returning s.user_id, (s.state->>'revision')::bigint as rev,
    a.moedas - (a.state->>'coins')::bigint as dif_moedas,
    a.cristais - (a.state->>'crystals')::bigint as dif_cristais
)
insert into farm.receipts(user_id,id,revision,kind,coins,crystals)
select user_id, gen_random_uuid(), rev, 'admin_balance', dif_moedas, dif_cristais
from alterado
returning user_id, revision, coins as variacao_moedas, crystals as variacao_cristais;

