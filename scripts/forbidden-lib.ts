import { inflateSync } from 'node:zlib';

export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s_-]/gu, '');
}

export function parseTerms(value: string): string[] {
  const terms = [
    ...new Set(value.split(/\r?\n/).map(normalize).filter(Boolean)),
  ];
  if (terms.length === 0) throw new Error('A lista de verificação está vazia.');
  return terms;
}

export function matches(value: string, terms: readonly string[]): boolean {
  const normalized = normalize(value);
  return terms.some((term) => normalized.includes(term));
}

/** Inclui texto simples, comprimido e internacional; rejeita chunks corrompidos. */
export function pngMetadata(data: Buffer): string {
  if (
    !data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    throw new Error('Assinatura PNG inválida.');
  }
  const text: string[] = [];
  let position = 8;
  let ended = false;
  while (position + 12 <= data.length) {
    const length = data.readUInt32BE(position);
    if (position + length + 12 > data.length)
      throw new Error('Chunk PNG truncado.');
    const kind = data.toString('ascii', position + 4, position + 8);
    const payload = data.subarray(position + 8, position + 8 + length);
    const separator = payload.indexOf(0);
    if (kind === 'tEXt') text.push(payload.toString('latin1'));
    if (kind === 'zTXt') {
      if (separator < 1 || payload[separator + 1] !== 0)
        throw new Error('Metadado PNG inválido.');
      text.push(payload.subarray(0, separator).toString('latin1'));
      text.push(
        inflateSync(payload.subarray(separator + 2), {
          maxOutputLength: 16_777_216,
        }).toString('latin1'),
      );
    }
    if (kind === 'iTXt') {
      if (
        separator < 1 ||
        ![0, 1].includes(payload[separator + 1] ?? -1) ||
        payload[separator + 2] !== 0
      )
        throw new Error('Metadado PNG inválido.');
      const languageEnd = payload.indexOf(0, separator + 3);
      const translatedEnd = payload.indexOf(0, languageEnd + 1);
      if (languageEnd < 0 || translatedEnd < 0)
        throw new Error('Metadado PNG inválido.');
      text.push(payload.subarray(0, separator).toString('latin1'));
      text.push(
        payload.subarray(languageEnd + 1, translatedEnd).toString('utf8'),
      );
      const value = payload.subarray(translatedEnd + 1);
      text.push(
        (payload[separator + 1] === 1
          ? inflateSync(value, { maxOutputLength: 16_777_216 })
          : value
        ).toString('utf8'),
      );
    }
    position += length + 12;
    if (kind === 'IEND') {
      ended = true;
      break;
    }
  }
  if (!ended) throw new Error('PNG sem marcador final.');
  return text.join('\n');
}
