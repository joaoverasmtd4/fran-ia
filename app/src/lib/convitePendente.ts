// Token de convite guardado enquanto a pessoa entra ou cria a conta.
const CHAVE = 'fran_convite_pendente';

export function guardarConvitePendente(token: string): void {
  try {
    sessionStorage.setItem(CHAVE, token);
  } catch {
    // Sem armazenamento: a pessoa precisa abrir o link de novo.
  }
}

export function lerConvitePendente(): string | null {
  try {
    return sessionStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

export function limparConvitePendente(): void {
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    // Nada a limpar se o armazenamento não existe.
  }
}
