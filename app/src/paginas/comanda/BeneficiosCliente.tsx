// Pacote, plano e vale que o cliente pode usar para pagar a comanda aberta.
import { useState } from 'react';
import { Aviso, Botao, Campo, Dinheiro, formatarDinheiro, Linha, ListraPoste } from '../../componentes/kit';
import { chamar, cliente as banco, paraCentavos, useConsulta } from '../../lib/dados';
import { dataBr } from '../../lib/dados/clube';

export type LinhaBeneficio =
  | { forma: 'pacote' | 'assinatura'; ref: string; itens: string[]; valor: number }
  | { forma: 'vale_presente'; codigo: string; valor: number };

export type BeneficioUsado = {
  /** Vai como está para p_pagamentos de fechar_comanda (valor em reais). */
  linha: LinhaBeneficio;
  centavos: number;
  rotulo: string;
};

type Props = {
  comandaId: string;
  clienteId: string;
  /** Quanto ainda falta pagar, em centavos, já sem o que foi usado aqui. */
  falta: number;
  usados: BeneficioUsado[];
  onMudar: (usados: BeneficioUsado[]) => void;
};

type Disponiveis = {
  assinaturas: { id: string; plano: string; status: string; servicos: string[] }[];
  pacotes: { id: string; nome: string; saldo: number; expira_em: string; servicos: string[] }[];
};

export default function BeneficiosCliente({ comandaId, clienteId, falta, usados, onMudar }: Props) {
  const q = useConsulta(async () => {
    const db = banco();
    const [b, comanda, itens] = await Promise.all([
      chamar(db.rpc('beneficios_do_cliente', { p_cliente: clienteId })),
      chamar(db.from('comandas').select('subtotal, desconto').eq('id', comandaId).single()),
      chamar(db.from('comanda_itens').select('id, tipo, ref_id, nome, qtd, total').eq('comanda_id', comandaId).order('criado_em').order('id')),
    ]);
    return { b: b as unknown as Disponiveis, comanda, itens };
  }, [comandaId, clienteId]);
  const [codigo, setCodigo] = useState('');
  const [valorVale, setValorVale] = useState<number | null>(null);
  const [erroVale, setErroVale] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);

  if (q.erro) return <Aviso tipo="erro" onTentar={q.recarregar}>{q.erro}</Aviso>;
  if (!q.dados) return <ListraPoste andando rotulo="Vendo o que o cliente já tem" />;
  const { b, comanda, itens } = q.dados;

  const subtotal = paraCentavos(comanda.subtotal);
  const liquido = subtotal - paraCentavos(comanda.desconto);
  const cobertos = new Set(usados.flatMap((u) => ('itens' in u.linha ? u.linha.itens : [])));

  // Mesma conta de fechar_comanda: valor do item já com o desconto da comanda rateado.
  function cobrir(servicos: string[], limite: number) {
    const ids: string[] = [];
    const nomes: string[] = [];
    let soma = 0;
    let usos = 0;
    for (const i of itens) {
      if (i.tipo !== 'servico' || !servicos.includes(i.ref_id) || cobertos.has(i.id) || usos + i.qtd > limite) continue;
      const novo = soma + (subtotal > 0 ? (paraCentavos(i.total) * liquido) / subtotal : 0);
      if (Math.round(novo) > falta) continue;
      soma = novo;
      usos += i.qtd;
      ids.push(i.id);
      nomes.push(i.nome);
    }
    return { ids, nomes, usos, centavos: Math.round(soma) };
  }

  const jaUsado = (ref: string) => usados.some((u) => 'ref' in u.linha && u.linha.ref === ref);
  const opcoes = [
    ...b.pacotes.map((p) => ({ forma: 'pacote' as const, id: p.id, nome: p.nome, apoio: `saldo ${p.saldo}, vence ${dataBr(p.expira_em)}`, ...cobrir(p.servicos, p.saldo) })),
    ...b.assinaturas.map((a) => ({ forma: 'assinatura' as const, id: a.id, nome: a.plano, apoio: `assinatura ${a.status}`, ...cobrir(a.servicos, Infinity) })),
  ].filter((o) => !jaUsado(o.id));

  async function usarVale() {
    const cod = codigo.trim().toUpperCase();
    setErroVale(null);
    if (!cod) return setErroVale('Digite o código do vale.');
    if (usados.some((u) => 'codigo' in u.linha && u.linha.codigo === cod)) return setErroVale('Este vale já está na lista.');
    setLendo(true);
    try {
      // Barbeiro não lê vales: nesse caso o banco só confere ao fechar.
      const achados = await chamar(banco().from('vales_presente').select('saldo, status').eq('codigo', cod));
      const v = achados[0];
      if (v && v.status !== 'ativo') return setErroVale('Este vale ainda não foi pago ou foi cancelado.');
      const saldo = v ? paraCentavos(v.saldo) : Infinity;
      const centavos = Math.min(valorVale ? paraCentavos(valorVale) : falta, saldo, falta);
      if (!v && !valorVale) return setErroVale('Informe quanto usar do vale.');
      if (centavos <= 0) return setErroVale('Este vale não tem saldo.');
      onMudar([...usados, { linha: { forma: 'vale_presente', codigo: cod, valor: centavos / 100 }, centavos, rotulo: `Vale ${cod}` }]);
      setCodigo('');
      setValorVale(null);
    } catch (e) {
      setErroVale(e instanceof Error ? e.message : 'Não foi possível ler o vale.');
    } finally {
      setLendo(false);
    }
  }

  return (
    <section aria-label="Benefícios do cliente" className="flex flex-col gap-2 border-y border-linha py-2">
      <h3 className="font-semibold">O cliente já tem</h3>
      {usados.map((u, i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <span className="min-w-0 flex-1 break-words font-semibold">{u.rotulo}</span>
          <Dinheiro valor={u.centavos / 100} />
          <Botao variante="texto" onClick={() => onMudar(usados.filter((_, j) => j !== i))}>Tirar</Botao>
        </div>
      ))}
      {opcoes.length === 0 && usados.length === 0 && <p className="text-aco-forte">Sem pacote nem assinatura válidos.</p>}
      <ul className="divide-y divide-linha">
        {opcoes.map((o) => (
          <li key={o.id}>
            <Linha titulo={o.nome}
              apoio={o.ids.length ? `${o.apoio}. Cobre: ${o.nomes.join(', ')}` : `${o.apoio}. Não cobre itens desta comanda`}
              valor={o.ids.length ? (
                <Botao variante="secundario" aria-label={`Usar ${o.nome}, ${formatarDinheiro(o.centavos / 100)}`}
                  onClick={() => onMudar([...usados, {
                    linha: { forma: o.forma, ref: o.id, itens: o.ids, valor: o.centavos / 100 }, centavos: o.centavos, rotulo: o.nome,
                  }])}>
                  Usar
                </Botao>
              ) : undefined} />
          </li>
        ))}
      </ul>
      {falta > 0 && (
        <details>
          <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-azul-poste">Usar vale-presente</summary>
          <div className="flex flex-col gap-2 pt-1">
            <Campo rotulo="Código do vale" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <Campo tipo="dinheiro" rotulo="Quanto usar" ajuda="Em branco, usa o que der." valor={valorVale} onValor={setValorVale} />
            {erroVale && <Aviso tipo="erro">{erroVale}</Aviso>}
            <Botao variante="secundario" largo carregando={lendo} onClick={() => void usarVale()}>Usar vale</Botao>
          </div>
        </details>
      )}
    </section>
  );
}
