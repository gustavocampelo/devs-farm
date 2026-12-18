import { dayMs, type Report } from '../domain/absence';
import { ToolArt } from './ToolArt';
import { Art } from './Art';
import './return.css';
const actionNames = {
  plow: 'Terra arada',
  plant: 'Plantio',
  water: 'Rega',
  harvest: 'Colheita',
  produce: 'Produção iniciada',
  collect: 'Coleta',
};
function duration(ms: number) {
  const t = Math.floor(ms / 1000);
  return t < 60
    ? t + ' s'
    : t < 3600
      ? Math.floor(t / 60) + ' min'
      : Math.floor(t / 3600) + ' h ' + Math.floor((t % 3600) / 60) + ' min';
}
export function ReturnReport({
  data: d,
  open,
}: {
  data: Report;
  open: (name: string) => void;
}) {
  return (
    <div className="returnCard">
      <div className="farmPost">
        <Art id="Casa" />
        <div>
          <small>Tempo fora · {duration(d.duration)}</small>
          <strong>
            {!d.done
              ? 'Sua fazenda'
              : d.done === 1
                ? '1 tarefa concluída'
                : d.done + ' tarefas concluídas'}
          </strong>
        </div>
      </div>
      {!!d.labor.length && (
        <div className="shift">
          <strong>Turno da equipe</strong>
          {d.labor.map(({ key, n }) => (
            <small key={key}>
              {
                (
                  {
                    earnings: 'Moedas da pesca',
                    fish: 'Peixes',
                    plant: 'Plantios',
                    water: 'Regas',
                    harvest: 'Colheitas',
                    cook: 'Refeições',
                    house: 'Cuidados na casa',
                    barn: 'Cuidados no celeiro',
                    feed: 'Refeições dos animais',
                    lost: 'Viveiros sem alimento',
                  } as Record<string, string>
                )[key]
              }{' '}
              · {n}
            </small>
          ))}
        </div>
      )}
      {d.actions.length > 0 && (
        <div className="tally">
          {d.actions.map(({ key, count }) => (
            <div key={key}>
              <ToolArt action={key} />
              <span>{actionNames[key]}</span>
              <b>×{count}</b>
            </div>
          ))}
        </div>
      )}
      <div className="returnEnergy">
        <div>
          Energia ao voltar{' '}
          <b>
            {d.current} / {d.max}
          </b>
        </div>
        <progress value={d.current} max={d.max} />
        <small>
          Ao sair {d.previous} · Gasta {d.spent} · Recuperada{' '}
          {d.current + d.spent - d.previous}
        </small>
      </div>
      {(d.xp > 0 || d.crystals > 0) && (
        <strong>
          +{d.xp} XP
          {d.levels > 0
            ? ' · +' +
              d.levels +
              (d.levels === 1 ? ' nível · +' : ' níveis · +') +
              d.crystals +
              ' cristais'
            : ''}
        </strong>
      )}
      {(d.crops > 0 || d.goods > 0 || d.rotten > 0) && (
        <button onClick={() => open('Mapa')}>
          Ver no mapa{d.crops ? ' · ' + d.crops + ' para colher' : ''}
          {d.rotten ? ' · ' + d.rotten + ' para recuperar' : ''}
          {d.goods ? ' · ' + d.goods + ' para coletar' : ''}
        </button>
      )}
      {d.pending > 0 && (
        <button onClick={() => open('Fila')}>
          {d.paused
            ? 'Fila pausada'
            : d.waiting
              ? 'Aguardando energia'
              : 'Fila em andamento'}{' '}
          · {d.pending}
        </button>
      )}
      <button className="returnPlay" onClick={() => open('')}>
        Voltar à fazenda
      </button>
    </div>
  );
}
export function DailyHeader({
  now,
  claimed,
}: {
  now: number;
  claimed: number;
}) {
  const seconds = Math.ceil((dayMs - (now % dayMs)) / 1000);
  const clock = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return (
    <div className="farmPost">
      <Art id="Missões" />
      <div>
        <strong>Missões diárias · {claimed}/3</strong>
        <small>Renovam em {clock} · 21h de Brasília</small>
      </div>
    </div>
  );
}
