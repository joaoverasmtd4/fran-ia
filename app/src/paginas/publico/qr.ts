// QR code mínimo, sem dependência: modo byte, correção M, versões 1 a 10 (até 213 bytes).
const POR_BLOCO = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCOS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALINHAMENTO = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

function mult(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function correcao(dados: number[], grau: number): number[] {
  const gerador = new Array<number>(grau).fill(0);
  gerador[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < grau; j++) gerador[j] = mult(gerador[j], raiz) ^ (gerador[j + 1] ?? 0);
    raiz = mult(raiz, 2);
  }
  const resto = new Array<number>(grau).fill(0);
  for (const b of dados) {
    const fator = b ^ (resto.shift() as number);
    resto.push(0);
    gerador.forEach((c, i) => (resto[i] ^= mult(c, fator)));
  }
  return resto;
}

/** Matriz de módulos (true = escuro), ou null se o texto não couber. */
export function gerarQr(texto: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(texto)];
  let versao = 0;
  let total = 0;
  let capacidade = 0;
  for (let v = 1; v <= 10 && !versao; v++) {
    let modulos = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const a = Math.floor(v / 7) + 2;
      modulos -= (25 * a - 10) * a - 55;
      if (v >= 7) modulos -= 36;
    }
    total = Math.floor(modulos / 8);
    capacidade = total - POR_BLOCO[v - 1] * BLOCOS[v - 1];
    if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= capacidade * 8) versao = v;
  }
  if (!versao) return null;

  const bits: number[] = [];
  const por = (valor: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  por(4, 4);
  por(bytes.length, versao < 10 ? 8 : 16);
  bytes.forEach((b) => por(b, 8));
  por(0, Math.min(4, capacidade * 8 - bits.length));
  por(0, (8 - (bits.length % 8)) % 8);
  const dados: number[] = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; dados.length < capacidade; p++) dados.push(p % 2 ? 0x11 : 0xec);

  const nb = BLOCOS[versao - 1];
  const ec = POR_BLOCO[versao - 1];
  const curtos = nb - (total % nb);
  const tamCurto = Math.floor(total / nb) - ec;
  const blocos: number[][] = [];
  const corr: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const b = dados.slice(k, (k += tamCurto + (i < curtos ? 0 : 1)));
    blocos.push(b);
    corr.push(correcao(b, ec));
  }
  const fim: number[] = [];
  for (let i = 0; i <= tamCurto; i++) for (const b of blocos) if (i < b.length) fim.push(b[i]);
  for (let i = 0; i < ec; i++) for (const c of corr) fim.push(c[i]);

  const n = versao * 4 + 17;
  const m = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const fixo = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const marcar = (x: number, y: number, escuro: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    m[y][x] = escuro;
    fixo[y][x] = true;
  };
  for (let i = 0; i < n; i++) {
    marcar(6, i, i % 2 === 0);
    marcar(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        marcar(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
  }
  const pos = ALINHAMENTO[versao - 1];
  pos.forEach((cx, i) =>
    pos.forEach((cy, j) => {
      const u = pos.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === u) || (i === u && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) marcar(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );
  if (versao >= 7) {
    let r = versao;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const v = (versao << 12) | r;
    for (let i = 0; i < 18; i++) {
      const bit = ((v >>> i) & 1) === 1;
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      marcar(a, b, bit);
      marcar(b, a, bit);
    }
  }
  // formato: correção M (00) com a máscara 0
  const formato = (masc: number) => {
    let r = masc;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((masc << 10) | r) ^ 0x5412;
    const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) marcar(8, i, bit(i));
    marcar(8, 7, bit(6));
    marcar(8, 8, bit(7));
    marcar(7, 8, bit(8));
    for (let i = 9; i < 15; i++) marcar(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) marcar(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) marcar(8, n - 15 + i, bit(i));
    marcar(8, n - 8, true);
  };
  formato(0);

  let k = 0;
  for (let direita = n - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita = 5;
    for (let v = 0; v < n; v++)
      for (let j = 0; j < 2; j++) {
        const x = direita - j;
        const y = ((direita + 1) & 2) === 0 ? n - 1 - v : v;
        if (fixo[y][x]) continue;
        const bit = k < fim.length * 8 && ((fim[k >>> 3] >>> (7 - (k & 7))) & 1) === 1;
        k++;
        m[y][x] = bit !== ((x + y) % 2 === 0);
      }
  }
  return m;
}
