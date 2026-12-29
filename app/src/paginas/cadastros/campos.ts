// Leitura do que a pessoa digita. undefined = inválido; null = deixado em branco.
export function lerPct(texto: string): number | null | undefined {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n <= 100 ? n : undefined;
}

export function lerDuracao(texto: string): number | null | undefined {
  const t = texto.trim();
  if (t === '') return null;
  if (!/^\d{1,4}$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 && n % 5 === 0 ? n : undefined;
}

export function lerInteiro(texto: string): number | null | undefined {
  const t = texto.trim();
  if (t === '') return null;
  return /^-?\d{1,6}$/.test(t) ? Number(t) : undefined;
}

export const ERRO_PCT = 'Use um número de 0 a 100.';
export const ERRO_DURACAO = 'Use minutos de 5 em 5: 15, 30, 45…';
