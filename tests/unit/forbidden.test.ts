import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import {
  matches,
  normalize,
  parseTerms,
  pngMetadata,
} from '../../scripts/forbidden-lib';

function png(kind: string, payload: Buffer) {
  const chunk = (type: string, value: Buffer) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(value.length);
    header.write(type, 4, 'ascii');
    return Buffer.concat([header, value, Buffer.alloc(4)]);
  };
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk(kind, payload),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('Verificador de originalidade', () => {
  it('normaliza acentos, caixa e separadores', () => {
    expect(normalize(' ÁRVORE - AZUL_\n')).toBe('arvoreazul');
    expect(matches('uma Árvore_azul', parseTerms('árvore azul'))).toBe(true);
  });
  it('rejeita lista ausente e elimina duplicatas', () => {
    expect(() => parseTerms('\n ')).toThrow();
    expect(parseTerms('Árvore Azul\narvore-azul')).toEqual(['arvoreazul']);
  });
  it('não acusa texto sem correspondência', () => {
    expect(matches('campo verde', ['arvoreazul'])).toBe(false);
  });
  it('lê texto PNG', () => {
    expect(
      pngMetadata(png('tEXt', Buffer.from('Title\0Árvore Azul', 'latin1'))),
    ).toContain('Árvore Azul');
  });
  it('descomprime texto PNG', () => {
    const payload = Buffer.concat([
      Buffer.from('Title\0\0'),
      deflateSync(Buffer.from('Árvore Azul', 'latin1')),
    ]);
    expect(pngMetadata(png('zTXt', payload))).toContain('Árvore Azul');
  });
  it.each([0, 1])('lê texto internacional com compressão %i', (flag) => {
    const value = Buffer.from('Árvore Azul');
    const payload = Buffer.concat([
      Buffer.from('Title\0'),
      Buffer.from([flag, 0, 0, 0]),
      flag ? deflateSync(value) : value,
    ]);
    expect(pngMetadata(png('iTXt', payload))).toContain('Árvore Azul');
  });
  it('falha com PNG inválido ou truncado', () => {
    expect(() => pngMetadata(Buffer.from('invalid'))).toThrow();
    expect(() =>
      pngMetadata(png('tEXt', Buffer.from('value')).subarray(0, 18)),
    ).toThrow();
  });
});
