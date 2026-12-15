import { createClient } from '@supabase/supabase-js';
import { cachedUser, rememberUser } from './localSave';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: 'pkce',
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : undefined;
export const mock =
  import.meta.env.DEV && import.meta.env.VITE_MOCK_BACKEND === 'true';
export async function currentUser(): Promise<string | undefined> {
  if (mock) return cachedUser();
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data.session) {
      await rememberUser(data.session.user.id);
      return data.session.user.id;
    }
  }
  if (!navigator.onLine) return cachedUser();
}
export async function login(): Promise<string | undefined> {
  if (mock) {
    await rememberUser('development-user');
    return 'development-user';
  }
  if (!navigator.onLine)
    throw new Error('O primeiro login precisa de internet.');
  if (!supabase)
    throw new Error('O login está aguardando a configuração do projeto.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: new URL(import.meta.env.BASE_URL, location.origin).href,
    },
  });
  if (error) throw error;
}
export async function logout() {
  if (!mock && supabase) {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }
  await rememberUser();
}
