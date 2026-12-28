import { FarmUpdate } from './FarmUpdate';
import { Sunset } from './Sunset';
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
    <>
      <Sunset pending={pending} error={error} signIn={signIn} />
      <FarmUpdate blocked={pending} />
    </>
  );
}
