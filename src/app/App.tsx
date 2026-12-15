import { useEffect, useRef, useState } from 'react';
import { currentUser, login, mock } from '../services/auth';
import { Live } from './Live';
import { useUI } from './uiStore';
import { mountApp, unmountApp } from '../ui/App';

function FarmHost() {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (element.current) void mountApp(element.current);
    return () => unmountApp();
  }, []);
  return <div ref={element} />;
}
export function App() {
  const [user, setUser] = useState<string>();
  const [loading, setLoading] = useState(true);
  const { pending, error, setPending, setError } = useUI();
  useEffect(() => {
    let active = true;
    void currentUser()
      .then((id) => {
        if (active) setUser(id);
      })
      .catch(() => {
        if (active) setError('Não foi possível restaurar a sessão.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setError]);
  if (mock && location.search.includes('preview=1'))
    return <Live user="preview-valley-3" />;
  if (loading)
    return (
      <main className="loading" role="status">
        Carregando seu cantinho…
      </main>
    );
  if (user)
    return mock && location.search.includes('legacy=1') ? (
      <FarmHost />
    ) : (
      <Live user={user} />
    );
  async function signIn() {
    setPending(true);
    setError('');
    try {
      const id = await login();
      if (id) setUser(id);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Não foi possível entrar.',
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="login-screen">
      <section className="login-card">
        <span className="eyebrow">SEU CANTINHO, SEU TEMPO</span>
        <h1>
          Devs <em>Farm</em>
        </h1>
        <img
          className="mascot"
          src={`${import.meta.env.BASE_URL}valley/cottage.png`}
          alt="Casa do Vale das Macieiras"
        />
        <p>
          Pequenas sementes.
          <br />
          Grandes histórias para cultivar.
        </p>
        <button
          className="google"
          disabled={pending}
          onClick={() => void signIn()}
        >
          <span aria-hidden="true">G</span>
          {pending ? 'Entrando…' : 'Entrar com o Google'}
        </button>
        <small>Use sua conta Google para entrar e sincronizar a fazenda.</small>
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
        <details>
          <summary>Privacidade e informações</summary>
          <p>
            Login por Google e Supabase. O progresso local pertence à conta
            reconhecida neste dispositivo. As ações são sincronizadas quando há
            internet. Sem telemetria.
          </p>
          <p>
            Jogo independente e original. Não afiliado a nenhum outro jogo ou
            marca.
          </p>
        </details>
      </section>
    </main>
  );
}
