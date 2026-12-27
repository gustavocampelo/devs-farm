import { supabase, mock } from './auth';
import type { Runtime } from '../sync/runtime';
import type { Walker } from '../game/Visitors';
import type { State } from '../domain/state';
export type Contact = Walker & {
  farmName: string;
  level: number;
  relation: 'friend' | 'sent' | 'received' | 'blocked' | 'new';
};
export type Entry = {
  id: number;
  at: number;
  name: string;
  code?: string;
  crop?: string;
  event: 'visit' | 'steal' | 'caught' | 'heal' | 'water';
};
export type Pulse = {
  history?: Entry[];
  parcels?: Record<string, number>;
  tea?: boolean;
  patrol?: boolean;
  hearts?: Record<string, number>;
  lastRead?: number;
  guarded?: boolean;
  discoverable?: boolean;
  code: string;
  serverTime: number;
  people: Walker[];
  guests: Record<string, { start: number; until: number }>;
  invite: number | null;
  requests: number;
  shared?: number;
};
export type Registry = Pulse & {
  contacts: Contact[];
  known: number[];
  rates: Record<string, number>;
};
export type RescueInfo = {
  tasks: number;
  plots: number;
  seeds: number;
  cleared: boolean;
  pausedGrow: boolean;
};
export type Visit = Pulse & {
  rescue?: { tasks: number; plots: number; planted: number; auto: boolean };
  respawn?: RescueInfo;
  position: State['position'];
  medicine: number;
  canHelp: boolean;
  canSteal: boolean;
  outing: boolean;
  relation: Contact['relation'];
  version: string;
  farm: Pick<
    State,
    | 'tiles'
    | 'objects'
    | 'house'
    | 'size'
    | 'farmName'
    | 'rain'
    | 'revision'
    | 'shared'
    | 'workTime'
    | 'respawnRevision'
  > & { code: string; name: string; staff?: State['crew'] };
};
export async function square<T>(
  r: Runtime,
  event: string,
  code = '',
  params: Record<string, unknown> = {},
): Promise<T> {
  if (mock || !supabase || !navigator.onLine || !r.writer)
    throw Error(
      'Entre na conta online no dispositivo ativo para acessar a vila.',
    );
  const { error, data } = await supabase
    .rpc('farm_square', {
      p_event: event,
      p_code: code,
      p_data: { ...params, epoch: r.epoch, device: r.deviceId },
    })
    .abortSignal(AbortSignal.timeout(12500));
  if (error)
    throw Error(
      error.code === 'P0001'
        ? error.message
        : 'Não foi possível falar com a vila. Tente de novo.',
    );
  if (data?.error)
    throw Object.assign(Error(data.error), { revoked: data.revoked });
  return data as T;
}
