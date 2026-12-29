export type Tema = 'escuro' | 'claro';

const CHAVE_ARMAZENAMENTO = 'fran-ia-tema';

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE_ARMAZENAMENTO) === 'claro' ? 'claro' : 'escuro';
  } catch {
    return 'escuro';
  }
}

export function salvarTema(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_ARMAZENAMENTO, tema);
  } catch {
    // Armazenamento indisponível (modo privado, bloqueio): o tema vale só nesta sessão.
  }
}

export function aplicarClasseTema(tema: Tema): void {
  document.documentElement.classList.toggle('claro', tema === 'claro');
}

export function temaAtual(): Tema {
  return document.documentElement.classList.contains('claro') ? 'claro' : 'escuro';
}
