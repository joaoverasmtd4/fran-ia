// CSV para o Excel brasileiro: separador ";", vírgula decimal, BOM e fim de linha CRLF.
export type Celula = string | number | null;

function celula(v: Celula): string {
  if (v === null) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  // Nome que começa com = + - @ viraria fórmula na planilha.
  const texto = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export const dinheiroCsv = (v: number | null) => (v === null ? '' : Number(v).toFixed(2).replace('.', ','));

export function montarCsv(linhas: Celula[][]): string {
  return `\uFEFF${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;
}

export function baixarCsv(nome: string, linhas: Celula[][]): void {
  const url = URL.createObjectURL(new Blob([montarCsv(linhas)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
