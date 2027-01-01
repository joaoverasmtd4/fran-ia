// Preço já com promoção, calculado no banco: o mesmo que a comanda cobra.
export type Previsao = {
  cheio: number;
  desconto: number;
  total: number;
  itens: { promocao_id: string; nome: string; desconto: number; premio: boolean }[];
  condicionais: { promocao_id: string; nome: string; formas: string[]; total: number }[];
  premios?: { premio_id: string; nome: string; ganha: string; expira_em: string | null }[];
};

const FORMAS: Record<string, string> = { dinheiro: 'dinheiro', pix: 'Pix', credito: 'crédito', debito: 'débito' };
export const nomesFormas = (formas: string[]) => formas.map((f) => FORMAS[f] ?? f).join(' ou ');
