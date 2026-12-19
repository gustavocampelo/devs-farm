import { ornaments } from '../content/christmas';
import { growth } from '../domain/engine';
import { recipes } from '../domain/haven';
import { animalSheet, frameSize, species } from '../game/animals';
import { animalFrame } from '../game/companion';
import { animalCall, chime } from '../game/barnSounds';
import { useMemo, useState, useRef, useEffect } from 'react';
import { Icon, type IconName } from './ToolArt';
import { Art } from './Art';
import {
  catalog,
  productions,
  trees,
  fruitValues,
  rarities,
  pens,
} from '../content/catalog';
import { cultures } from '../content/cultures';
import { footprint } from '../domain/landscape';
import type { State, Payload } from '../domain/state';
import type { Runtime } from '../sync/runtime';
import { Portrait, Fitting } from './Homestead';

function AnimalPreview({ id }: { id: string }) {
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = preview.current!;
    const ctx = canvas.getContext('2d')!;
    const atlas = animalSheet(id);
    const kind = species(id);
    const start = performance.now();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function paint() {
      const time = performance.now() - start;
      const phase = time % 11000;
      const n = still
        ? 0
        : animalFrame(
            kind,
            time,
            phase > 7800 && phase < 9600,
            phase >= 9600 && pens.includes(id),
          );
      ctx.clearRect(0, 0, frameSize, frameSize);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        atlas,
        (n % 12) * frameSize + 14,
        Math.floor(n / 12) * frameSize + 28,
        116,
        116,
        0,
        0,
        frameSize,
        frameSize,
      );
    }
    paint();
    if (still) return;
    const timer = setInterval(paint, 50);
    return () => clearInterval(timer);
  }, [id]);
  return (
    <canvas
      aria-hidden
      className="pixel"
      ref={preview}
      width={frameSize}
      height={frameSize}
    />
  );
}
const categories: Record<string, string> = {
  all: 'Tudo',
  seed: 'Sementes',
  garden: 'Horta',
  meal: 'Cozinha',
  product: 'Colheita',
  christmas: 'Natal',
  decor: 'Terreno',
  furniture: 'Decoração',
  production: 'Criação',
  supply: 'Ração',
  pet: 'Pets',
  cosmetic: 'Roupas',
};
const sections: Record<string, IconName> = {
  all: 'all',
  seed: 'plant',
  garden: 'water',
  meal: 'harvest',
  product: 'harvest',
  christmas: 'decor',
  decor: 'decor',
  furniture: 'furniture',
  production: 'production',
  supply: 'feed',
  pet: 'pet',
  cosmetic: 'cosmetic',
};
const fold = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const byId = new Map(catalog.map((p) => [p.id, p]));
function info(id: string, s: State) {
  const item = byId.get(id),
    key = id.split(':')[1] ?? id;
  const crop = cultures.find((c) => c.id === key),
    product = productions[key],
    watered = id.endsWith(':watered');
  const meal = id.startsWith('meal:')
    ? recipes.find((d) => d.crop === key)
    : undefined;
  const ornament = ornaments.get(id);
  const group = ornament
    ? 'christmas'
    : meal
      ? 'meal'
      : (item?.category ?? 'product');
  const name =
    (meal?.name ?? item?.name ?? crop?.name ?? product?.name ?? id) +
    (watered ? ' · regado' : '');
  const quantity = s.inventory[id] ?? 0,
    price =
      item?.price ??
      (crop
        ? Math.floor(crop.salePrice * (watered ? 1.1 : 1))
        : (product?.price ?? 0));
  const currency = item?.currency ?? 'coins',
    level = item?.level ?? 1;
  const tree = trees.indexOf(id);
  const size =
    item &&
    (id === 'plot' || ['christmas', 'decor', 'production'].includes(group))
      ? footprint(id, s.stored.find((o) => o.itemId === id)?.tier).join(' × ')
      : '';
  const [part, variant] = key.split('-');
  const layer = part as keyof State['appearance'];
  const equipped =
    group === 'cosmetic'
      ? s.appearance[layer] === Number(variant) &&
        (!s.appearance.dress || !['top', 'bottom'].includes(layer))
      : s.pet === id;
  const appearance = { ...s.appearance, [layer]: Number(variant) };
  if (layer === 'top' || layer === 'bottom') appearance.dress = 0;
  const description = meal
    ? 'Recupera ' + meal.energy + ' de energia. Preparado na casa.'
    : id === 'medicine'
      ? 'Recupera uma plantação apodrecida. Use na sua horta ou durante uma visita.'
      : id === 'plot'
        ? 'Terra de plantio. Coloque em um quadrado livre, are e plante. Ao guardar, volta à mochila.'
        : group === 'furniture'
          ? 'Casa ou celeiro · 1 × 1. Entre e escolha Editar para posicionar a peça.'
          : crop && group === 'seed'
            ? 'Cresce em ' +
              crop.durationMs / 60000 +
              ' min · +' +
              crop.xp +
              ' XP. Venda por ' +
              crop.salePrice +
              ' moedas.'
            : group === 'product'
              ? 'Venda por ' + price + ' moedas a unidade.'
              : tree >= 0
                ? rarities[tree] +
                  ' · ' +
                  fruitValues[tree] +
                  ' moedas por fruta. Uma safra por hora.'
                : id === 'trail'
                  ? 'O fazendeiro prefere andar por estes caminhos.'
                  : id === 'lake'
                    ? 'Pesque, cultive peixes e complete o álbum.'
                    : group === 'supply'
                      ? 'Uma porção alimenta todos os animais de um viveiro.'
                      : group === 'pet'
                        ? 'Você pode escolher este pet no celeiro ou na mochila para acompanhar você.'
                        : group === 'cosmetic'
                          ? 'Veja como fica antes de vestir.'
                          : id === 'pen'
                            ? 'Abriga cinco ovelhas. Amplie para receber mais.'
                            : item?.output
                              ? 'Produz ' +
                                productions[item.output]!.name.toLowerCase() +
                                ' em ' +
                                item.duration! / 3600000 +
                                ' h.'
                              : (ornament?.description ??
                                'Escolha um espaço livre no campo para colocar este item.');
  return {
    id,
    name,
    group,
    quantity,
    price,
    currency,
    level,
    description,
    size,
    key,
    equipped,
    appearance,
    unique: item?.unique,
  };
}
type Props = {
  requested: string;
  r: Runtime;
  shop: boolean;
  open: (v: string) => void;
  equip: (id: string) => void;
  plant: (id: string) => void;
};
export function Stock({ requested, r, shop, open, equip, plant }: Props) {
  const s = r.state;
  const [cat, setCat] = useState(
      requested
        ? ornaments.has(requested)
          ? 'christmas'
          : (catalog.find((i) => i.id === requested)?.category ?? 'cosmetic')
        : shop
          ? 'seed'
          : 'all',
    ),
    [query, search] = useState(''),
    [chosen, choose] = useState(requested),
    [amount, setAmount] = useState(1),
    [order, sort] = useState('default'),
    [busy, setBusy] = useState(false),
    [trade, setTrade] = useState(0),
    [message, notify] = useState(''),
    [confirm, setConfirm] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const entries = useMemo(
    () =>
      (shop
        ? catalog
            .filter((i) => !(i.category === 'cosmetic' && i.price === 0))
            .map((i) => i.id)
        : Object.keys(s.inventory).filter((id) => s.inventory[id]! > 0)
      ).map((id) => info(id, s)),
    [s, shop],
  );
  const list = entries.filter(
    (i) =>
      (cat === 'all' ||
        cat === i.group ||
        (cat === 'decor' && i.group === 'christmas')) &&
      fold(i.name).includes(fold(query)) &&
      (order !== 'available' ||
        (i.level <= s.level &&
          i.price <= s[i.currency] &&
          !(i.unique && i.quantity))),
  );
  if (order === 'name')
    list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  if (order === 'quantity') list.sort((a, b) => b.quantity - a.quantity);
  if (order === 'price') list.sort((a, b) => a.price - b.price);
  const current = list.find((i) => i.id === chosen) ?? list[0];
  const select = (id = '') => {
    choose(id);
    setAmount(1);
    setConfirm(false);
    notify('');
    r.notice = '';
  };
  useEffect(() => {
    if (grid.current) grid.current.scrollTop = 0;
  }, [cat, query, order, shop]);
  useEffect(() => {
    if (requested)
      grid.current
        ?.querySelector('[aria-pressed=true]')
        ?.scrollIntoView({ block: 'nearest' });
  }, [requested]);
  const change = (section: string) => {
    setCat(section);
    search('');
    sort('default');
    select();
  };
  const swap = () => {
    const match =
      current &&
      byId.has(current.id) &&
      current.quantity > 0 &&
      current.price > 0
        ? current
        : undefined;
    change(match?.group ?? (shop ? 'all' : 'seed'));
    select(match?.id);
    open(shop ? 'Mochila' : 'Loja');
  };
  const locked = useRef(false);
  const commit = async (payload: Payload, text: string) => {
    if (busy || locked.current) return;
    locked.current = true;
    setBusy(true);
    r.notice = '';
    try {
      await r.dispatch(payload);
      if (payload.type === 'buy') chime('buy');
      if (payload.type === 'buy' || payload.type === 'sell')
        setTrade((v) => v + 1);
      notify(text);
      setAmount(1);
      setConfirm(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível concluir.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  function detail(i: ReturnType<typeof info>) {
    const max = shop
      ? i.unique
        ? 1
        : Math.min(99, Math.floor(s[i.currency] / Math.max(1, i.price)))
      : Math.min(i.quantity, 9999);
    const q = Math.max(1, Math.min(max, amount));
    const total = i.price * q,
      unit = i.currency === 'coins' ? 'moedas' : 'cristais';
    const sale = !shop && i.group === 'product';
    const reason = shop
      ? i.unique && i.quantity
        ? 'Já adquirido'
        : s.level < i.level
          ? 'Libera no nível ' + i.level
          : max === 0 || s[i.currency] < i.price
            ? 'Faltam ' + (i.price - s[i.currency]) + ' ' + unit
            : ''
      : '';
    const risky = (sale && q > 1) || (shop && i.currency === 'crystals');
    const setQ = (v: number) => {
      setConfirm(false);
      setAmount(Math.max(1, Math.min(max, v)));
      notify('');
    };
    const pensHere = s.objects.filter(
      (o) => pens.includes(o.itemId) && (o.male ?? 0) + (o.female ?? 0) > 0,
    );
    const button = (text: string, fn: () => void, disabled = false) => (
      <button
        className="primary"
        disabled={busy || disabled || !r.writer}
        onClick={fn}
      >
        {text}
      </button>
    );
    return (
      <div className="inspect">
        <div className="itemView" key={i.id}>
          {i.group === 'cosmetic' ? (
            <Portrait s={{ ...s, appearance: i.appearance }} />
          ) : i.id.startsWith('pet-') || pens.includes(i.id) ? (
            <AnimalPreview id={i.id} />
          ) : (
            <Art id={i.id} />
          )}
        </div>
        <div className="itemCopy">
          <small>
            {categories[i.group]}
            {i.size ? ' · ' + i.size : ''} · {i.quantity} na mochila
          </small>
          <h2>{i.name}</h2>
          <p>{i.description}</p>
        </div>
        <div className="deal">
          {shop &&
            i.quantity > 0 &&
            i.size &&
            button('Colocar no campo · ' + i.quantity, () => equip(i.id))}
          {shop && i.quantity > 0 && i.group === 'furniture' && (
            <>
              {button('Mobiliar casa', () => open('Quarto'))}
              {button('Mobiliar celeiro', () => open('Celeiro'))}
            </>
          )}
          {shop || sale ? (
            <>
              {!i.unique && !reason && (
                <div className="stepper">
                  <button
                    aria-label="Diminuir quantidade"
                    disabled={busy || q <= 1}
                    onClick={() => setQ(q - 1)}
                  >
                    −
                  </button>
                  <input
                    aria-label="Quantidade"
                    type="number"
                    min={1}
                    max={max}
                    value={amount === 0 ? '' : q}
                    disabled={busy}
                    onBlur={() => {
                      if (!amount) setAmount(1);
                    }}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) =>
                      e.target.value === ''
                        ? (setConfirm(false), setAmount(0))
                        : setQ(Number.parseInt(e.target.value) || 1)
                    }
                  />
                  <button
                    aria-label="Aumentar quantidade"
                    disabled={busy || q >= max}
                    onClick={() => setQ(q + 1)}
                  >
                    +
                  </button>
                  <button
                    disabled={busy || q === max}
                    onClick={() => setQ(max)}
                  >
                    Máx.
                  </button>
                </div>
              )}
              {confirm && (
                <button onClick={() => setConfirm(false)}>Voltar</button>
              )}
              {button(
                reason ||
                  (confirm ? 'Confirmar' : shop ? 'Comprar' : 'Vender') +
                    ' ' +
                    q +
                    ' · ' +
                    total +
                    ' ' +
                    unit,
                () => {
                  if (risky && !confirm) {
                    setConfirm(true);
                    return;
                  }
                  void commit(
                    { type: shop ? 'buy' : 'sell', quantity: q, id: i.id },
                    (shop ? 'Comprou ' : 'Vendeu ') +
                      q +
                      ' × ' +
                      i.name +
                      ' · ' +
                      (shop ? '−' : '+') +
                      total +
                      ' ' +
                      unit,
                  );
                },
                !!reason,
              )}
            </>
          ) : i.group === 'furniture' ? (
            <>
              {button('Mobiliar casa', () => open('Quarto'))}
              {button('Mobiliar celeiro', () => open('Celeiro'))}
            </>
          ) : i.group === 'meal' ? (
            button(
              'Comer',
              () =>
                void commit({ type: 'eat', id: i.key }, 'Energia recuperada.'),
            )
          ) : i.id === 'medicine' ? (
            s.tiles.some((t) => growth(t, r.now()).rotten) ? (
              s.tiles.map((t, j) =>
                growth(t, r.now()).rotten ? (
                  <button
                    className="primary"
                    key={t.id}
                    disabled={busy}
                    onClick={() =>
                      void commit(
                        { type: 'heal', id: t.id, readyAt: t.readyAt! },
                        'Canteiro recuperado!',
                      )
                    }
                  >
                    Recuperar · Canteiro {j + 1} ({t.x + 1}, {t.y + 1})
                  </button>
                ) : null,
              )
            ) : (
              <small>
                Nenhuma planta apodrecida aqui. Você também pode ajudar amigos.
              </small>
            )
          ) : i.group === 'seed' ? (
            button('Plantar ' + i.name.replace(/^Semente de /, ''), () =>
              plant(i.key),
            )
          ) : i.id === 'horse' ? (
            <>
              {button('Personalizar e montar', () => open('Montaria'))}
              {i.equipped &&
                button(
                  'Descansar',
                  () =>
                    void commit(
                      { type: 'pet', id: '', name: s.petName },
                      'Cavalo descansando',
                    ),
                )}
            </>
          ) : i.group === 'pet' ? (
            button(
              i.equipped ? 'Descansar' : 'Acompanhar',
              () =>
                void commit(
                  { type: 'pet', id: i.equipped ? '' : i.id, name: s.petName },
                  i.equipped ? 'Pet descansando' : 'Pet acompanhando',
                ),
            )
          ) : i.group === 'cosmetic' ? (
            button(
              i.equipped ? 'Em uso' : 'Vestir',
              () =>
                void commit(
                  {
                    type: 'avatar',
                    appearance: i.appearance,
                    name: s.name,
                    farmName: s.farmName,
                  },
                  'Visual atualizado',
                ),
              i.equipped,
            )
          ) : i.group === 'supply' ? (
            pensHere.length ? (
              pensHere.map((o) => (
                <button
                  key={o.id}
                  disabled={busy || !r.writer}
                  onClick={() => {
                    animalCall(o.itemId);
                    void commit(
                      { type: 'manage', action: 'feed', id: o.id },
                      'Animais alimentados',
                    );
                  }}
                >
                  Alimentar · {byId.get(o.itemId)?.name} ({o.x + 1}, {o.y + 1})
                </button>
              ))
            ) : (
              button('Ver viveiros', () => open('Casa'))
            )
          ) : (
            button('Colocar no campo', () => equip(i.id))
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="stock">
      <div className="stockBar">
        <label>
          <Icon name="search" />
          <input
            type="search"
            aria-label="Buscar itens"
            placeholder="Buscar…"
            value={query}
            onChange={(e) => {
              setCat('all');
              search(e.target.value);
              select();
            }}
          />
        </label>
        <select
          aria-label="Ordenar itens"
          value={order}
          onChange={(e) => {
            sort(e.target.value);
            select();
          }}
        >
          <option value="default">Padrão</option>
          <option value="name">Nome</option>
          {shop ? (
            <>
              <option value="price">Preço</option>
              <option value="available">Posso comprar</option>
            </>
          ) : (
            <option value="quantity">Quantidade</option>
          )}
        </select>
        <button className="swap" onClick={swap}>
          <Art id={shop ? 'Mochila' : 'Loja'} />
          {shop ? 'Mochila' : 'Loja'}
        </button>
      </div>
      <div className="filters">
        {Object.entries(categories)
          .filter(
            ([key]) => key === 'all' || entries.some((i) => i.group === key),
          )
          .map(([key, name]) => (
            <button
              key={key}
              aria-pressed={cat === key}
              onClick={() => change(key)}
            >
              {key === 'christmas' ? (
                <Art id="winter-pine" />
              ) : (
                <Icon name={sections[key]!} />
              )}{' '}
              {name}
            </button>
          ))}
      </div>
      <div className="shelves">
        <div className="slots" ref={grid}>
          {list.map((i) => (
            <button
              className="slot"
              data-locked={shop && i.level > s.level}
              key={i.id}
              aria-pressed={i.id === current?.id}
              onClick={() => select(i.id)}
            >
              {i.group === 'cosmetic' ? (
                <Fitting s={s} id={i.id} />
              ) : (
                <Art id={i.id} />
              )}
              <span>
                {i.name === 'Mochila'
                  ? 'Mochila de costas'
                  : i.name.replace(/^Semente de /, '')}
              </span>
              {shop ? (
                <small>
                  {i.level > s.level ? (
                    <>
                      <Icon name="lock" /> Nv. {i.level}
                    </>
                  ) : i.quantity && i.unique ? (
                    <>
                      <Icon name="check" /> Adquirido
                    </>
                  ) : (
                    <>
                      <Icon name={i.currency === 'coins' ? 'coin' : 'gem'} />
                      {i.price}
                    </>
                  )}
                </small>
              ) : (
                <b aria-label={i.equipped ? 'Equipado' : undefined}>
                  {i.equipped ? <Icon name="check" /> : i.quantity}
                </b>
              )}
            </button>
          ))}
          {!shop &&
            list.length > 0 &&
            Array.from({ length: Math.max(0, 15 - list.length) }, (_, j) => (
              <div className="spare" aria-hidden key={j} />
            ))}
          {!list.length && (
            <div className="empty">
              <Art id="Mochila" />
              <strong>
                {entries.length
                  ? 'Nenhum item encontrado'
                  : 'Sua mochila está vazia'}
              </strong>
              <button onClick={entries.length ? () => change('all') : swap}>
                {entries.length ? 'Limpar filtros' : 'Ir à loja'}
              </button>
            </div>
          )}
        </div>
        {current && detail(current)}
      </div>
      <div role="status" className="receipt">
        {r.notice ||
          (message ? (
            <span
              key={trade}
              className={/^(Comprou|Vendeu)/.test(message) ? 'paid' : ''}
            >
              {/^(Comprou|Vendeu)/.test(message) && (
                <Icon name={shop ? 'Mochila' : 'sell'} />
              )}{' '}
              {message}
            </span>
          ) : (
            <>
              {list.length} {list.length === 1 ? 'item' : 'itens'} ·{' '}
              <Icon name="coin" /> {s.coins} moedas · <Icon name="gem" />{' '}
              {s.crystals} cristais
            </>
          ))}
      </div>
    </div>
  );
}
