import { useEffect, useRef, useState } from 'react';
import { Icon } from './ToolArt';
import type { Visit } from '../services/square';

export function Respawn({
  view,
  busy,
  changed,
  close,
  confirm,
}: {
  view: Visit;
  busy: boolean;
  changed: boolean;
  close: () => void;
  confirm: (clear: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [clear, choose] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const info = view.rescue!;
  return (
    <dialog
      ref={dialog}
      className="rescue"
      aria-labelledby="rescueTitle"
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2 id="rescueTitle">
        <Icon name="Casa" /> Respawn · {view.farm.farmName}
      </h2>
      <strong>
        {view.farm.name} · {view.farm.code}
      </strong>
      <p>
        O fazendeiro volta para perto de casa. Os NPCs voltam a caminhar e a
        equipe começa um novo turno.
      </p>
      <div className="rescueCounts">
        <span>
          <Icon name="Fila" /> {info.tasks} na fila
        </span>
        <span>
          <Icon name="plant" /> {info.planted} de {info.plots} plantados
        </span>
      </div>
      <p>
        Toda a fila será cancelada, inclusive a tarefa em andamento. Ações
        locais ainda sem sincronizar podem ficar apenas no backup do jogador.
      </p>
      <fieldset disabled={busy || changed}>
        <legend>O que fazer com a horta?</legend>
        <label>
          <input
            type="radio"
            name="beds"
            checked={!clear}
            onChange={() => choose(false)}
          />
          <span>
            <b>Preservar a plantação</b>Manter as culturas e o tempo de
            crescimento.
          </span>
        </label>
        <label>
          <input
            type="radio"
            name="beds"
            checked={clear}
            onChange={() => choose(true)}
          />
          <span>
            <b>Zerar os canteiros</b>Remover as plantas, devolver uma semente
            por cultura e deixar a terra pronta para arar.
          </span>
        </label>
      </fieldset>
      {clear && (
        <p className="warning">
          O crescimento será perdido.
          {info.auto
            ? ' Flora ficará de folga para não replantar. O dono pode retomar o turno na Vila.'
            : ''}
        </p>
      )}
      {changed && !busy && (
        <p role="alert">
          A fazenda mudou. Feche e abra o respawn para revisar os dados.
        </p>
      )}
      <footer>
        <button disabled={busy} onClick={close}>
          Cancelar
        </button>
        <button disabled={busy || changed} onClick={() => confirm(clear)}>
          {busy
            ? 'Reiniciando…'
            : clear
              ? 'Confirmar e zerar canteiros'
              : 'Confirmar respawn'}
        </button>
      </footer>
    </dialog>
  );
}
