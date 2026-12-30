export type Tema = 'claro' | 'escuro';

// Chave nova: a identidade atual começa no claro, mesmo para quem usou a versão escura antiga.
const CHAVE_ARMAZENAMENTO = 'fran-ia-tema-2';

// Cor da barra do navegador, igual à faixa do topo de cada tema.
const COR_BARRA: Record<Tema, string> = { claro: '#131A2A', escuro: '#060911' };

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE_ARMAZENAMENTO) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

export function salvarTema(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_ARMAZENAMENTO, tema);
  } catch {
    // Armazenamento indisponível (modo privado, bloqueio): o tema vale só nesta sessão.
  }
}

// Só enfeite: a luz ambiente acompanha a hora (manhã mais clara, noite mais quente).
function aplicarLuz(): void {
  const h = new Date().getHours();
  document.documentElement.dataset.luz = h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite';
}

document.addEventListener('visibilitychange', aplicarLuz);

export function aplicarClasseTema(tema: Tema): void {
  aplicarLuz();
  document.documentElement.classList.toggle('escuro', tema === 'escuro');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_BARRA[tema]);
}

export function temaAtual(): Tema {
  return document.documentElement.classList.contains('escuro') ? 'escuro' : 'claro';
}
