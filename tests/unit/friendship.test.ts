import { describe, it, expect } from 'vitest';
import {
  friendshipLevel,
  readyGift,
  voice,
  speech,
} from '../../src/content/friendship';
describe('Laços da Vila', () => {
  it('respeita limites, progresso anterior e retirada em ordem', () => {
    expect([0, 4, 5, 19, 20, 49, 50, 99, 100].map(friendshipLevel)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4,
    ]);
    expect(readyGift(100, 1)).toBe(true);
    expect(readyGift(20, 2)).toBe(false);
    expect(readyGift(100, 4)).toBe(false);
  });
  it('dá uma história a cada perfil e mantém a identidade nas próximas visitas', () => {
    const ids = [
      'giovanni',
      'grow',
      'feed',
      'fish',
      'keep',
      ...Array.from({ length: 7 }, (_, i) => 'npc-' + i),
    ];
    expect(new Set(ids.map((id) => voice(id).trait)).size).toBe(ids.length);
    for (const id of ids) {
      const chapters = [0, 5, 20, 50, 100].map((points) =>
        speech(id, 'talk', points, 0),
      );
      expect(new Set(chapters).size).toBe(5);
      for (const action of ['play', 'hug', 'hello'] as const) {
        const lines = [0, 1, 2].map((turn) => speech(id, action, 100, turn));
        expect(new Set(lines).size).toBe(3);
      }
    }
    expect(voice('npc-740').invite).toBeTruthy();
    expect(voice('npc-740').trait).toBe('Conserta e inventa coisas');
  });
});
