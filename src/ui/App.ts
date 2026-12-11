import { currentUser, login, logout, mock } from '../services/auth';
import { loadSave, persist, deleteLocal } from '../services/localSave';
import {
  buy,
  cancelTasks,
  createSave,
  dailyPrice,
  defaultAppearance,
  energyWait,
  sell,
  xpRequired,
} from '../core/game';
import { Store } from '../core/store';
import type { Action, Appearance } from '../core/types';
import { crops } from '../data/crops';
import { items } from '../data/items';
import { pets } from '../data/pets';
import { clothing } from '../data/cosmetics';
import type { FarmScene } from '../game/FarmScene';
import type Phaser from 'phaser';

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );
const asset = (id: string) => `${import.meta.env.BASE_URL}assets/${id}.png`;
const tools: [Action | 'move', string, string][] = [
  ['move', 'Mover', '↗'],
  ['plow', 'Arar', '⛏'],
  ['plant', 'Plantar', '♧'],
  ['water', 'Regar', '≈'],
  ['weed', 'Capinar', '✂'],
  ['spray', 'Anti-praga', '◌'],
  ['harvest', 'Colher', '▱'],
];
let root: HTMLElement;
let store: Store;
let scene: FarmScene;
let game: Phaser.Game | undefined;
let hudTimer: ReturnType<typeof setInterval> | undefined;
let dispose: (() => void) | undefined;
let mountGeneration = 0;
export function unmountApp() {
  mountGeneration++;
  dispose?.();
  dispose = undefined;
  if (hudTimer) clearInterval(hudTimer);
  hudTimer = undefined;
  game?.destroy(true);
  game = undefined;
  document.querySelector('dialog')?.remove();
  document.querySelector('#toasts')?.remove();
}

export function toast(message: string) {
  if (!message) return;
  let region = document.querySelector<HTMLElement>('#toasts');
  if (!region) {
    region = document.createElement('div');
    region.id = 'toasts';
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  const item = document.createElement('p');
  item.textContent = message;
  region.append(item);
  while (region.children.length > 3) region.firstElementChild?.remove();
  setTimeout(() => item.remove(), 4500);
}
function modal(title: string, body: string) {
  document.querySelector('dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<header><h2>${title}</h2><button aria-label="Fechar" data-close>×</button></header><div class="modal-body">${body}</div>`;
  document.body.append(dialog);
  dialog
    .querySelector('[data-close]')
    ?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  return dialog;
}
async function enter(userId: string) {
  root.innerHTML = '<main class="loading">Cultivando seu cantinho…</main>';
  const existing = await loadSave(userId);
  store = new Store(existing ?? createSave(userId, Date.now()));
  if (!existing) creator(true);
  else await farm();
}
export async function mountApp(target: HTMLElement) {
  const generation = ++mountGeneration;
  root = target;
  try {
    const id = await currentUser();
    if (generation !== mountGeneration) return;
    if (id) {
      await enter(id);
      return;
    }
  } catch {
    toast('Não foi possível carregar a sessão.');
  }
  loginScreen();
}
function loginScreen() {
  game?.destroy(true);
  game = undefined;
  if (hudTimer) clearInterval(hudTimer);
  dispose?.();
  root.innerHTML = `<main class="login-screen"><div class="login-art" aria-hidden="true"></div><section class="login-card"><span class="eyebrow">SEU CANTINHO, SEU TEMPO</span><h1>Devs <em>Farm</em></h1><img class="mascot" src="${asset('icon-192')}" alt="Fazendeiro e companheiro em pixel art"/><p>Pequenas sementes.<br/>Grandes histórias para cultivar.</p><button class="google" id="google"><span aria-hidden="true">G</span> Entrar com o Google</button><small>Seu progresso fica salvo na sua conta Google.</small><nav><a href="#privacidade">Política de Privacidade</a><a href="#sobre">Sobre</a></nav>${mock ? '<small class="dev-label">Ambiente local de desenvolvimento</small>' : ''}</section></main>`;
  root.querySelector('#google')?.addEventListener('click', () => {
    void (async () => {
      try {
        const id = await login();
        if (id) await enter(id);
      } catch (error) {
        toast(
          error instanceof Error ? error.message : 'Não foi possível entrar.',
        );
      }
    })();
  });
  root
    .querySelector('[href="#sobre"]')
    ?.addEventListener('click', () =>
      modal(
        'Sobre',
        '<p>Jogo independente e original. Não afiliado a nenhum outro jogo ou marca.</p><p>Devs Farm · em desenvolvimento.</p>',
      ),
    );
  root
    .querySelector('[href="#privacidade"]')
    ?.addEventListener('click', () =>
      modal(
        'Política de Privacidade',
        '<p>A entrada usa sua conta Google por meio do Supabase. O progresso é armazenado neste dispositivo e, quando configurada, na nuvem. Nome e foto de perfil identificam sua conta. Não usamos telemetria nem cookies publicitários.</p><p>Você pode apagar os dados locais nas configurações. A exclusão de dados da conta na nuvem depende do administrador do projeto.</p>',
      ),
    );
}
function creator(first: boolean) {
  const appearance: Appearance = {
    ...(first ? defaultAppearance : store.save.appearance),
  };
  const form = `<div class="creator"><div class="character-preview" id="character-preview"></div><form id="appearance-form"><label>Nome do personagem<input id="name" maxlength="30" value="${escape(store.save.name)}" required/></label><label>Nome da fazenda<input id="farm-name" maxlength="40" value="${escape(store.save.farmName)}" required/></label>${Object.entries(
    clothing,
  )
    .map(
      ([layer, options]) =>
        `<label>${({ body: 'Corpo', hair: 'Cabelo', top: 'Blusa', bottom: 'Calça / saia', dress: 'Vestido', shoes: 'Sapatos', hat: 'Chapéu', accessory: 'Acessório' } as Record<string, string>)[layer]}<select name="${layer}">${options.map((name, i) => `<option value="${i}" ${appearance[layer as keyof Appearance] === i ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`,
    )
    .join(
      '',
    )}<label>Tom de pele<select name="skin">${Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${appearance.skin === i ? 'selected' : ''}>Tom ${i + 1}</option>`).join('')}</select></label>${['hairColor', 'primary', 'secondary'].map((channel) => `<label>${({ hairColor: 'Cor do cabelo', primary: 'Cor principal', secondary: 'Cor secundária' } as Record<string, string>)[channel]}<select name="${channel}">${Array.from({ length: 16 }, (_, i) => `<option value="${i}" ${appearance[channel as keyof Appearance] === i ? 'selected' : ''}>Cor ${i + 1}</option>`).join('')}</select></label>`).join('')}<button class="primary" type="submit">${first ? 'Começar minha fazenda' : 'Salvar aparência'}</button></form></div>`;
  const dialog = modal(first ? 'Do seu jeitinho' : 'Guarda-roupa', form);
  if (first) {
    dialog.querySelector('[data-close]')?.remove();
    dialog.addEventListener('cancel', (e) => e.preventDefault());
  }
  const preview = () => {
    const holder = dialog.querySelector('#character-preview')!;
    holder.innerHTML = Object.keys(clothing)
      .map(
        (layer) =>
          `<span style="background-image:url('${asset(`${layer}-${appearance[layer as keyof Appearance]}`)}')"></span>`,
      )
      .join('');
  };
  preview();
  dialog.querySelectorAll('select').forEach((select) =>
    select.addEventListener('change', () => {
      appearance[select.name as keyof Appearance] = Number(select.value);
      preview();
    }),
  );
  dialog.querySelector('form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    store.save.name =
      (dialog.querySelector('#name') as HTMLInputElement).value.trim() ||
      'Cultivador';
    store.save.farmName =
      (dialog.querySelector('#farm-name') as HTMLInputElement).value.trim() ||
      'Meu cantinho';
    store.save.appearance = appearance;
    store.changed();
    void persist(store.save);
    dialog.close();
    if (first) void farm();
  });
}
async function farm() {
  root.innerHTML = `<main class="game-shell"><header class="hud"><div class="farm-brand"><strong id="farm-name-label"></strong><span id="level-label"></span><progress id="xp" max="100"></progress></div><div class="wallet"><span id="coins"></span><span id="crystals"></span><span id="energy"></span><small id="energy-time"></small></div><button id="menu-button" aria-label="Configurações">☰</button></header><aside class="tool-rail"><span class="rail-title">FERRAMENTAS</span>${tools.map(([id, label, symbol]) => `<button data-tool="${id}" aria-label="${label}" title="${label}"><span>${symbol}</span><small>${label}</small></button>`).join('')}<select id="seed" aria-label="Semente">${crops.map((crop) => `<option value="${crop.id}">${crop.name} · ${crop.minutes} min</option>`).join('')}</select></aside><div id="farm-canvas" aria-label="Mapa da fazenda"></div><aside class="daily-panel"><span class="eyebrow">UM PASSO DE CADA VEZ</span><h2>Seu pequeno refúgio</h2><p>Prepare a terra, plante e acompanhe cada brotinho.</p><div id="queue-status"></div><button id="cancel-queue">Cancelar fila</button><p class="hint">Enfileire arar → plantar → regar. Seu personagem cuida do resto.</p></aside><nav class="game-tabs" aria-label="Navegação"><button data-tab="farm">⌂<span>Fazenda</span></button><button data-tab="shop">▧<span>Loja</span></button><button data-tab="inventory">▣<span>Mochila</span></button><button data-tab="quests">☆<span>Missões</span></button><button data-tab="more">☰<span>Mais</span></button></nav><div class="save-status" id="save-status">Salvo no dispositivo</div></main>`;
  const { startFarm } = await import('../game/FarmScene');
  const running = startFarm('farm-canvas', store, toast);
  game = running.game;
  scene = running.scene;
  if (import.meta.env.DEV && mock) {
    const { installTestHarness } = await import('../services/testHarness');
    installTestHarness(scene, store);
  }
  const changed = () => {
    renderHud();
    void persist(store.save).catch(() =>
      toast('Não foi possível salvar neste dispositivo. Exporte um backup.'),
    );
  };
  dispose = store.subscribe(changed);
  changed();
  hudTimer = setInterval(renderHud, 1000);
  root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((button) =>
    button.addEventListener('click', () => {
      scene.tool = button.dataset.tool as Action | 'move';
      root
        .querySelectorAll('[data-tool]')
        .forEach((b) => b.classList.toggle('selected', b === button));
    }),
  );
  root.querySelector('#seed')?.addEventListener('change', (event) => {
    scene.seed = (event.target as HTMLSelectElement).value;
  });
  root.querySelector('#cancel-queue')?.addEventListener('click', () => {
    cancelTasks(store.save);
    store.changed();
  });
  root.querySelector('#menu-button')?.addEventListener('click', settings);
  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button) =>
    button.addEventListener('click', () => {
      const tab = button.dataset.tab;
      if (tab === 'shop') shop();
      if (tab === 'inventory') inventory();
      if (tab === 'quests') quests();
      if (tab === 'more') settings();
    }),
  );
  if (!store.save.tutorialDone) tutorial();
}
function renderHud() {
  const s = store.save;
  const text = (id: string, value: string) => {
    const el = root.querySelector(`#${id}`);
    if (el) el.textContent = value;
  };
  text('farm-name-label', s.farmName);
  text(
    'level-label',
    s.level >= Math.min(s.levelCap, s.maxLevel)
      ? 'NÍVEL MÁXIMO'
      : `Nível ${s.level}`,
  );
  text('coins', `● ${s.coins}`);
  text('crystals', `◆ ${s.crystals}`);
  text('energy', `ϟ ${s.energy}/${s.energyMax}`);
  text(
    'energy-time',
    s.energy >= s.energyMax
      ? 'Energia cheia'
      : `+1 em ${Math.ceil(energyWait(s, Date.now()) / 1000)}s`,
  );
  text('queue-status', `Tarefas na fila: ${s.tasks.length}`);
  text(
    'save-status',
    navigator.onLine
      ? '● Salvo no dispositivo'
      : '○ Offline · salvo no dispositivo',
  );
  const progress = root.querySelector<HTMLProgressElement>('#xp');
  if (progress) {
    progress.max = xpRequired(s.level);
    progress.value = s.xp;
  }
}
function shop(category = 'seeds') {
  const catalog =
    category === 'seeds'
      ? crops.map((crop) => ({
          id: `seed:${crop.id}`,
          name: crop.name,
          price: crop.seedCost,
          currency: 'coins' as const,
          minLevel: crop.minLevel,
          sprite: crop.sprite,
        }))
      : items.filter((item) =>
          category === 'pets'
            ? item.category === 'pet'
            : category === 'crystals'
              ? item.currency === 'crystals' && item.category !== 'pet'
              : item.currency === 'coins',
        );
  const dialog = modal(
    'Uma novidade para sua fazenda',
    `<nav class="filters">${[
      ['seeds', 'Sementes'],
      ['coins', 'Moedas'],
      ['crystals', 'Cristais'],
      ['pets', 'Pets'],
    ]
      .map(
        ([id, name]) =>
          `<button data-filter="${id}" class="${category === id ? 'selected' : ''}">${name}</button>`,
      )
      .join(
        '',
      )}</nav><div class="catalog">${catalog.map((item) => `<article><div class="item-icon" style="background-image:url('${asset(item.sprite)}')"></div><h3>${item.name}</h3><p>Nível ${item.minLevel}</p><button data-buy="${item.id}" data-currency="${item.currency}" ${store.save.level < item.minLevel ? 'disabled' : ''}>${item.price} ${item.currency === 'coins' ? 'moedas' : 'cristais'}</button></article>`).join('')}</div><p>Loja de Cristais · pacotes em breve. Sem pagamentos disponíveis.</p>`,
  );
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-filter]')
    .forEach((button) =>
      button.addEventListener('click', () => shop(button.dataset.filter)),
    );
  dialog.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((button) =>
    button.addEventListener('click', () => {
      const error = buy(
        store.save,
        button.dataset.buy!,
        button.dataset.currency as 'coins' | 'crystals',
      );
      toast(error ?? 'Compra guardada na mochila!');
      store.changed();
    }),
  );
}
function inventory() {
  const entries = Object.entries(store.save.inventory).filter(
    ([, count]) => count > 0,
  );
  const dialog = modal(
    'Sua mochila',
    `<div class="inventory-list">${
      entries
        .map(([id, count]) => {
          const crop = crops.find((crop) => id.endsWith(crop.id));
          const item = items.find((item) => item.id === id);
          return `<article><span>${escape(crop?.name ?? item?.name ?? id)} <strong>×${count}</strong></span>${id.startsWith('product:') ? `<button data-sell="${crop!.id}">Vender · ${dailyPrice(crop!.id, Date.now())} moedas</button>` : item?.category === 'pet' ? `<button data-equip="${id}">${store.save.pet === id ? 'Equipado' : 'Equipar'}</button>` : ''}</article>`;
        })
        .join('') || '<p>A mochila está vazia.</p>'
    }</div><button id="sell-all">Vender todos os produtos</button>`,
  );
  dialog.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((button) =>
    button.addEventListener('click', () => {
      const earned = sell(store.save, button.dataset.sell!, 1, Date.now());
      toast(`+${earned} moedas`);
      store.changed();
      inventory();
    }),
  );
  dialog.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((button) =>
    button.addEventListener('click', () => {
      if (
        pets.some((pet) => pet.id === button.dataset.equip) &&
        (store.save.inventory[button.dataset.equip!] ?? 0) > 0
      ) {
        store.save.pet = button.dataset.equip;
        store.changed();
        toast('Seu companheiro está pronto!');
      }
    }),
  );
  dialog.querySelector('#sell-all')?.addEventListener('click', () => {
    if (!confirm('Vender todos os produtos da mochila?')) return;
    let earned = 0;
    for (const crop of crops)
      earned += sell(
        store.save,
        crop.id,
        store.save.inventory[`product:${crop.id}`] ?? 0,
        Date.now(),
      );
    store.changed();
    toast(`+${earned} moedas`);
    inventory();
  });
}
function quests() {
  modal(
    'Pequenas conquistas',
    `<p>Seu caminho está começando.</p>${[
      ['plow', 'Preparar a terra'],
      ['plant', 'Plantar sementes'],
      ['harvest', 'Colher frutos'],
    ]
      .map(
        ([id, title]) =>
          `<article class="quest"><strong>${title}</strong><span>${store.save.counters[id!] ?? 0} ações</span></article>`,
      )
      .join(
        '',
      )}<p>Missões diárias e recompensas ainda estão em desenvolvimento.</p>`,
  );
}
function tutorial() {
  const dialog = modal(
    'Bem-vindo ao seu cantinho',
    '<ol><li>Use Mover e toque no mapa para caminhar.</li><li>Escolha Arar e toque nos seis lotes.</li><li>Escolha Plantar e selecione os mesmos lotes: as ações ficam na fila.</li><li>Regue e espere o tempo real de crescimento.</li><li>Colha as plantas maduras e venda os produtos na Mochila.</li></ol><p>Você pode abrir menus enquanto o personagem trabalha. Cancelar uma tarefa pendente devolve energia e sementes.</p><button id="tutorial-done" class="primary">Vamos cultivar</button>',
  );
  dialog.querySelector('#tutorial-done')?.addEventListener('click', () => {
    store.save.tutorialDone = true;
    store.changed();
    dialog.close();
  });
}
function settings() {
  const dialog = modal(
    'Seu cantinho, suas escolhas',
    '<div class="settings-list"><button id="wardrobe">Guarda-roupa</button><button id="tutorial">Rever tutorial</button><button id="fullscreen">Tela cheia</button><button id="export">Exportar save</button><label><input id="reduced" type="checkbox"/> Efeitos reduzidos</label><button id="logout">Sair da conta</button><button id="delete-local">Apagar dados locais</button></div><p>Versão de desenvolvimento · backup na nuvem ainda indisponível.</p>',
  );
  dialog
    .querySelector('#wardrobe')
    ?.addEventListener('click', () => creator(false));
  dialog.querySelector('#tutorial')?.addEventListener('click', tutorial);
  dialog.querySelector('#fullscreen')?.addEventListener('click', () => {
    void document.documentElement
      .requestFullscreen()
      .catch(() => toast('Tela cheia indisponível neste navegador.'));
  });
  dialog.querySelector('#reduced')?.addEventListener('change', (event) => {
    scene.fx.reduced = (event.target as HTMLInputElement).checked;
  });
  dialog.querySelector('#export')?.addEventListener('click', () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(store.save, null, 2)], {
        type: 'application/json',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devs-farm-save.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  dialog.querySelector('#logout')?.addEventListener('click', () => {
    if (confirm('Sair desta conta? Seu progresso local será preservado.'))
      void logout().then(() => {
        dialog.close();
        loginScreen();
      });
  });
  dialog.querySelector('#delete-local')?.addEventListener('click', () => {
    if (
      confirm(
        'Apagar permanentemente o progresso local desta conta? Exporte um backup antes.',
      )
    )
      void deleteLocal(store.save.userId)
        .then(() => logout())
        .then(() => location.reload());
  });
}
