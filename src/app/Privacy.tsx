import { useRef, useState } from 'react';
import { mock, supabase } from '../services/auth';
import { Art } from './Art';

const topics = [
  'Acesso aos dados',
  'Correção de dados',
  'Exclusão da conta',
  'Portabilidade',
  'Compartilhamento dos dados',
  'Oposição ou revogação',
  'Revisão de decisão',
  'Outra dúvida',
];
export function Privacy({ owner }: { owner: string }) {
  const [expanded, expand] = useState(false);
  const [kind, select] = useState(topics[0]!);
  const [message, report] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function request() {
    if (lock.current || !supabase || mock) return;
    lock.current = true;
    setBusy(true);
    report('');
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user || data.user.id !== owner) throw Error();
      const previous = data.user.user_metadata.farm_privacy;
      if (
        previous?.kind === kind &&
        typeof previous.id === 'string' &&
        /^[0-9a-f-]{36}$/.test(previous.id)
      ) {
        report('Pedido já registrado. Protocolo ' + previous.id);
        return;
      }
      if (
        previous &&
        !window.confirm(
          'Já existe uma solicitação. Substituir pelo novo pedido?',
        )
      )
        return;
      const record = {
        id: crypto.randomUUID(),
        kind,
        created: new Date().toISOString(),
      };
      // An inbox marker only. Never authorize a change or erase an account on the basis of user metadata.
      const result = await supabase.auth.updateUser({
        data: { farm_privacy: record },
      });
      if (
        result.error ||
        result.data.user?.user_metadata.farm_privacy?.id !== record.id
      )
        throw Error();
      report(
        'Pedido registrado para análise manual. Protocolo ' +
          record.id +
          '. A resposta será pelo e-mail da conta.',
      );
    } catch {
      report(
        'Não consegui confirmar o pedido. Confira a conexão e a conta antes de tentar novamente.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="privacyCard">
      <Art id="Casa" />
      <div>
        <strong>Devs Farm · Gustavo Campelo</strong>
        <p>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={import.meta.env.BASE_URL + 'privacidade.html'}
          >
            Privacidade e termos de uso
          </a>
        </p>
        {expanded && (
          <div className="rights">
            <p>
              Pedidos de dados são analisados por Gustavo Campelo. O tipo e o
              protocolo ficam associados à sua conta. A exclusão exige
              verificação e não é automática.
            </p>
            {mock ? (
              <p>
                Solicitações disponíveis com o login Google no jogo publicado.
              </p>
            ) : (
              <>
                <label>
                  Tipo de solicitação
                  <select
                    value={kind}
                    disabled={busy}
                    onChange={(e) => {
                      select(e.target.value);
                      report('');
                    }}
                  >
                    {topics.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <button
                  disabled={busy || !supabase}
                  onClick={() => void request()}
                >
                  {busy ? 'Registrando…' : 'Registrar pedido'}
                </button>
                <p role="status">{message}</p>
              </>
            )}
          </div>
        )}
      </div>
      <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
        {expanded ? 'Recolher' : 'Privacidade'}
      </button>
    </article>
  );
}
