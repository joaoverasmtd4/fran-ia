export const MSG_FALHA = 'Não foi possível concluir. Tente de novo.';

type ErroComCodigo = { message?: unknown; code?: unknown };

// Mostra a mensagem em português que a função do banco devolve.
// Erro de rede, sem código ou de permissão (42xxx, PGRST) cai na mensagem genérica.
export function mensagemErro(erro: unknown): string {
  if (erro && typeof erro === 'object') {
    const { message, code } = erro as ErroComCodigo;
    const codigo = typeof code === 'string' ? code : '';
    const usavel =
      typeof message === 'string' &&
      message.trim() !== '' &&
      codigo !== '' &&
      !codigo.startsWith('42') &&
      !codigo.startsWith('PGRST');
    if (usavel) return message;
  }
  return MSG_FALHA;
}
