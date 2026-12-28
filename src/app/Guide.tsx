import { useEffect, useRef, useState } from 'react';
import type { State } from '../domain/state';
import { Hud } from './Hud';
import { Icon } from './ToolArt';

import { lessons } from '../content/guide';

function Film({ page, still }: { page: number; still: boolean }) {
  const poster = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const img = image.current;
    if (!img || !still) return;
    const show = () => {
      const ctx = poster.current?.getContext('2d');
      if (!ctx || !img.naturalWidth) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
    };
    if (img.complete) show();
    else img.addEventListener('load', show);
    return () => img.removeEventListener('load', show);
  }, [still]);
  return failed ? (
    <span className="guideMissing">
      Demonstração indisponível. Siga as instruções abaixo.
    </span>
  ) : (
    <>
      <img
        ref={image}
        width="560"
        height="264"
        src={import.meta.env.BASE_URL + 'valley/guide' + page + '.gif'}
        hidden={still}
        alt={'Demonstração · ' + lessons[page]![0]}
        onError={() => fail(true)}
      />
      {still && (
        <canvas
          ref={poster}
          width="560"
          height="264"
          aria-label={lessons[page]![0]}
          role="img"
        />
      )}
    </>
  );
}
export function Guide({
  s,
  now,
  finish,
}: {
  s: State;
  now: number;
  finish: (name: string) => Promise<void>;
}) {
  const first = !s.tutorial;
  const [title, name] = useState('');
  const [page, turn] = useState(0);
  const [still, freeze] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [busy, wait] = useState(false);
  const [error, report] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const [heading, description, icon, tip] = lessons[page]!;
  const last = page === lessons.length - 1;
  const farm = title.trim() || s.farmName;
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => freeze(motion.matches);
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);
  const change = (n: number) => {
    if (n < 0 || n >= lessons.length || busy) return;
    turn(n);
    if (body.current) body.current.scrollTop = 0;
  };
  async function done() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    report(false);
    try {
      await finish(farm);
    } catch {
      report(true);
      lock.current = false;
      wait(false);
    }
  }
  return (
    <div
      className="lesson"
      onKeyDown={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        )
          return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          change(page + (e.key === 'ArrowRight' ? 1 : -1));
        }
      }}
    >
      <div className="guideHead">
        <Icon name="Tutorial" />
        <strong>Guia da fazenda</strong>
        <label className="guideIndex">
          Índice <span aria-hidden>▾</span>
          <select
            aria-label="Ir para uma lição"
            value={page}
            disabled={busy}
            onChange={(e) => change(Number(e.target.value))}
          >
            {lessons.map(([text], n) => (
              <option key={text} value={n}>
                {n + 1}. {text}
              </option>
            ))}
          </select>
        </label>
        <button
          className="filmSwitch"
          aria-label={still ? 'Ativar animações' : 'Desativar animações'}
          title={still ? 'Ativar animações' : 'Desativar animações'}
          onClick={() => freeze((v) => !v)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path
              fill="currentColor"
              d={still ? 'M5 2L18 10L5 18Z' : 'M4 3H8V17H4ZM12 3H16V17H12Z'}
            />
          </svg>
        </button>
      </div>
      <div className="guideBody" ref={body}>
        <div className="guideScene" key={page}>
          <Film page={page} still={still} />
          {!page && (
            <div className="guideHud" aria-hidden="true">
              <Hud
                s={{ ...s, farmName: farm }}
                now={now}
                inert
                preview={{ still }}
                open={() => {}}
                exit={() => {}}
              />
            </div>
          )}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div className="guideTitle">
            <h2>{heading}</h2>
            <small>
              {page + 1} / {lessons.length}
            </small>
          </div>
          <p>{description}</p>
        </div>
        {first && page === 0 && (
          <label className="guideName">
            Nome da fazenda
            <input
              maxLength={40}
              placeholder={s.farmName}
              value={title}
              onChange={(e) => name(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        <div className="guideTip">
          <Icon name={icon} />
          <span>{tip}</span>
        </div>
      </div>
      {error && (
        <div role="alert">
          Não foi possível salvar. Confira a conexão e tente novamente.
        </div>
      )}
      <div className="guideProgress" aria-hidden="true">
        {lessons.map(([id], n) => (
          <i key={id} data-read={n <= page} />
        ))}
      </div>
      <div className="guideNav">
        <button
          className="guideSkip"
          disabled={busy}
          onClick={() => void done()}
        >
          Pular tutorial
        </button>
        {page > 0 && (
          <button disabled={busy} onClick={() => change(page - 1)}>
            Voltar
          </button>
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={() => (last ? void done() : change(page + 1))}
        >
          {busy
            ? 'Salvando…'
            : last
              ? first
                ? 'Começar'
                : 'Concluir'
              : 'Próximo'}
        </button>
      </div>
    </div>
  );
}
