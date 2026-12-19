import { useRef, useState } from 'react';
import { Title } from './Title';
import './sunset.css';

const birds = [
  [0, 0],
  [41, -17],
  [77, 5],
  [130, -6],
  [160, 15],
];
const river = [
  [649, 668],
  [679, 674],
  [671, 642],
  [689, 702],
  [660, 691],
  [679, 609],
  [737, 530],
];
const stars = [
  [98, 37],
  [578, 35],
  [834, 77],
  [892, 28],
  [1560, 312],
  [1301, 350],
  [1036, 527],
];

function ValleySky() {
  return (
    <div className="horizon" aria-hidden="true">
      <img
        fetchPriority="high"
        src={import.meta.env.BASE_URL + 'valley/sunset.png'}
        alt=""
        width="1672"
        height="941"
      />
      <svg viewBox="0 0 1672 941" shapeRendering="crispEdges">
        <g className="flock" fill="#3c2440">
          {birds.map(([x, y], i) => (
            <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
              <path
                className="wing"
                style={{ animationDelay: -i * 0.31 + 's' }}
                d="M-14 -7H-7V-5H-3V-3H3V-5H7V-7H14V-5H9V-3H6V0H2V3H-2V0H-6V-3H-9V-5H-14Z"
              />
            </g>
          ))}
        </g>
        {river.map(([x, y], i) => (
          <rect
            key={i}
            className="reflection"
            x={x}
            y={y}
            width={i % 2 ? 20 : 13}
            height="3"
            fill="#fffead"
            style={{ animationDelay: -i * 0.65 + 's' }}
          />
        ))}
        {stars.map(([x, y], i) => (
          <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
            <path
              className="starPoint"
              d="M-1 -8H1V-1H7V1H1V8H-1V1H-7V-1H-1Z"
              fill="#fffad9"
              style={{ animationDelay: -i * 0.9 + 's' }}
            />
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            className="chimney"
            fill="#ffdfce"
            d="M1394 175v-8h7v-4h12v5h5v8h-7v4h-12v-5Z"
            style={{ animationDelay: -i * 2 + 's' }}
          />
        ))}
      </svg>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22">
      <path
        fill="#4285f4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.76 3.27-8.09Z"
      />
      <path
        fill="#34a853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.94-6.16-4.55H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#fbbc05"
        d="M5.84 14.09a6.59 6.59 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86Z"
      />
      <path
        fill="#ea4335"
        d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.5 10.5 0 0 0 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84C6.71 7.3 9.14 5.36 12 5.36Z"
      />
    </svg>
  );
}

export function Sunset({
  pending,
  error,
  signIn,
}: {
  pending: boolean;
  error?: string;
  signIn: () => Promise<void>;
}) {
  const [paused, pause] = useState(false);
  const info = useRef<HTMLDialogElement>(null);

  return (
    <main className="sunset" data-paused={paused}>
      <ValleySky />
      <div className="dusk" aria-hidden="true" />
      <div className="fireflies" aria-hidden="true">
        {Array.from({ length: 32 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37.6) % 100) + '%',
              bottom: ((i * 27.3) % 44) + '%',
              animationDelay: -i * 1.38 + 's',
              animationDuration: 7 + (i % 7) + 's',
            }}
          />
        ))}
      </div>
      <section className="opening">
        <Title />
        <div className="entry">
          <button
            className="google"
            disabled={pending}
            onClick={() => void signIn()}
          >
            <GoogleMark />
            {pending ? 'Entrando…' : 'Entrar com o Google'}
          </button>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <p>
              Ao entrar, você concorda com os{' '}
              <a
                style={{ color: 'inherit' }}
                href={import.meta.env.BASE_URL + 'privacidade.html#termos'}
                target="_blank"
                rel="noreferrer"
              >
                termos de uso
              </a>
              .
            </p>
          )}
        </div>
      </section>
      <button
        className="pauseSky"
        title={paused ? 'Retomar animação' : 'Pausar animação'}
        aria-label={paused ? 'Retomar animação' : 'Pausar animação'}
        onClick={() => pause(!paused)}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="currentColor"
        >
          <path
            d={paused ? 'M4 2L18 10L4 18Z' : 'M4 3H8V17H4ZM12 3H16V17H12Z'}
          />
        </svg>
      </button>
      <div className="credits">
        <button onClick={() => info.current?.showModal()}>
          Privacidade e informações
        </button>
        <span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            width="18"
            height="18"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M6 1H14V3H16V5H18V12H16V14H14V16H12V18H11V20H9V18H8V16H6V14H4V12H2V5H4V3H6ZM8 5V6H7V10H8V11H12V10H13V6H12V5Z"
            />
          </svg>
          Vale das Macieiras
        </span>
      </div>
      <dialog ref={info} aria-labelledby="privacyTitle">
        <h2 id="privacyTitle">Privacidade e informações</h2>
        <p>
          O Google identifica sua conta. O jogo salva a fazenda neste
          dispositivo e sincroniza o progresso com o Supabase quando há
          internet.
        </p>
        <p>
          Quem tiver seu código de amizade pode ver seu personagem, nível e os
          nomes do fazendeiro e da fazenda. Seu e-mail fica fora da busca.
        </p>
        <p>
          Desenvolvi o Devs Farm para explorar novas tecnologias e dar vida às
          minhas ideias. Obrigado por visitar o Vale das Macieiras! — Gustavo
          Campelo
        </p>
        <p>
          <a
            href={import.meta.env.BASE_URL + 'privacidade.html'}
            target="_blank"
            rel="noreferrer"
          >
            Ler privacidade e termos de uso
          </a>
        </p>
        <form method="dialog">
          <button>Voltar</button>
        </form>
      </dialog>
    </main>
  );
}
