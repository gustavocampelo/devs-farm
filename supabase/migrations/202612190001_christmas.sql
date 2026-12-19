-- Add only the new decor definitions, preserving saves and existing items.
do $$
declare
  data jsonb := farm.content();
  pieces jsonb;
begin
  select jsonb_object_agg(id, jsonb_build_object(
    'id', id, 'category','decor','currency','coins','price',price,
    'level',1,'width',w,'height',h,'unique',false,'solid',true,'sprite',id,'name',label
  )) into pieces from (values
    ('winter-pine','Pinheiro de Natal',90,2,2),
    ('winter-snowman','Boneco de neve',35,1,1),
    ('winter-gifts','Presentes do Vale',20,1,1),
    ('winter-lamp','Lampião de azevinho',45,1,1),
    ('winter-sleigh','Trenó de veludo',85,2,1),
    ('winter-deer','Rena de madeira',40,1,1),
    ('winter-ginger','Chalé de biscoito',95,2,2),
    ('winter-arch','Arco de bengalas',75,2,1),
    ('winter-mail','Correio do Noel',30,1,1),
    ('winter-globe','Globo de neve',55,1,1),
    ('winter-guard','Quebra-nozes',35,1,1),
    ('winter-bench','Banco de inverno',50,2,1)
  ) as t(id,label,price,w,h);
  data := jsonb_set(data,'{catalog}',(data->'catalog') || pieces);
  execute format('create or replace function farm.content() returns jsonb language sql immutable set search_path='''' as %L',format('select %L::jsonb',data::text));
end $$;
