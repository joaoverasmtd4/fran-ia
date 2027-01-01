import { useState } from 'react';
import { Aviso, Botao, Dinheiro, Etiqueta, Linha, TiraDias, Vazio, formatarDinheiro, type Status } from '../componentes/kit';
import { formatarHora, hojeNoFuso, somarDias, useConsulta } from '../lib/dados/util';
import { meuDia, type MetaDoDia } from '../lib/dados/relatorios';
import { useUnidadeAtual } from '../lib/unidade';
import { dataDeYmd, ymdDeData } from './agenda/tempo';
import { Carregando } from './cliente/comum';
import { Conta, dia } from './financeiro/comum';

const TIPOS: Record<string, string> = {
  faturamento: 'Faturamento', produtos: 'Produtos vendidos', bebidas: 'Bebidas vendidas', ticket: 'Ticket médio', servico: 'Serviço',
};

export default function MeuDia() {
  const { barbeariaId, barbeiroId, ehGestor, fuso, carregando } = useUnidadeAtual();
  if (!barbeariaId || carregando) return <Carregando texto="Abrindo o seu dia…" />;
  if (!barbeiroId) return <Vazio titulo="Seu login não está ligado a um barbeiro" texto={ehGestor ? 'Ligue o seu acesso a um barbeiro para ver a sua agenda e a sua comissão.' : 'Peça ao dono para ligar o seu acesso à equipe.'}
      acao={ehGestor ? <Botao para="/mais/equipe">Abrir a equipe</Botao> : undefined} />;
  return <Dia key={barbeariaId} barbeariaId={barbeariaId} fuso={fuso} />;
}

function Dia({ barbeariaId, fuso }: { barbeariaId: string; fuso: string }) {
  const hoje = hojeNoFuso(fuso);
  const [escolhido, setEscolhido] = useState(hoje);
  const dados = useConsulta(() => meuDia(barbeariaId, escolhido), [barbeariaId, escolhido]);
  const d = dados.dados;
  // Destaque do dia: o próximo horário que ainda não foi atendido.
  const proximo = d?.dia === d?.hoje
    ? d?.agenda.find((a) => ['agendado', 'confirmado'].includes(a.status) && new Date(a.fim).getTime() > Date.now())
    : undefined;

  return (
    <div className="flex flex-col gap-6">
      <TiraDias selecionado={dataDeYmd(escolhido)} onSelecionar={(x) => setEscolhido(ymdDeData(x))} inicio={dataDeYmd(somarDias(hoje, -6))} hoje={dataDeYmd(hoje)} />
      {dados.erro && <Aviso tipo="erro" onTentar={dados.recarregar}>{dados.erro}</Aviso>}
      {!d ? (
        dados.carregando && <Carregando texto="Abrindo o seu dia…" />
      ) : (
        <>
          <section aria-label="Meu dinheiro">
            <p className="text-apoio text-aco-forte">{d.nome}, comissão e gorjetas de {d.dia === d.hoje ? 'hoje' : dia(d.dia)}</p>
            <Dinheiro valor={Number(d.comissao_dia) + Number(d.gorjetas_dia)} tamanho="gg" tom="verde" />
            <dl>
              <Conta rotulo="Comissão do dia" valor={d.comissao_dia} />
              <Conta rotulo="Gorjetas do dia" valor={d.gorjetas_dia} />
              <Conta rotulo="Comissão no mês" valor={d.comissao_mes} />
              <Conta rotulo="Gorjetas no mês" valor={d.gorjetas_mes} />
              <Conta total rotulo="Em aberto para receber" valor={d.a_receber} />
            </dl>
            <ul>
              <li><Linha titulo="Comissões e vales" apoio="Extrato e recibos" para="/mais/comissoes" /></li>
            </ul>
          </section>

          <section aria-label="Minha agenda">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Minha agenda</h2>
            {proximo && (
              <p className="py-2">
                Próximo: <strong className="font-placa text-titulo">{formatarHora(proximo.inicio, fuso)}</strong> {proximo.cliente ?? 'Sem nome'}
              </p>
            )}
            {d.agenda.length === 0 ? (
              <Vazio titulo="Nenhum horário neste dia" texto="Quando marcarem com você, aparece aqui." />
            ) : (
              <ul className="divide-y divide-linha border-b border-linha">
                {d.agenda.map((a) => (
                  <li key={a.id}>
                    <Linha
                      inicio={<span className="w-16 shrink-0 font-placa font-semibold">{formatarHora(a.inicio, fuso)}</span>}
                      titulo={a.cliente ?? 'Sem nome'}
                      apoio={a.servicos ?? 'Sem serviço'}
                      valor={<Etiqueta status={a.status as Status} />}
                      para={a.comanda_id ? `/comandas/${a.comanda_id}` : undefined}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Minhas comandas">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Minhas comandas</h2>
            {d.comandas.length === 0 ? (
              <p className="py-4 text-aco-forte">Nenhuma comanda neste dia.</p>
            ) : (
              <ul className="divide-y divide-linha border-b border-linha">
                {d.comandas.map((c) => (
                  <li key={c.id}>
                    <Linha
                      titulo={c.cliente ?? `Comanda ${c.numero}`}
                      apoio={`${c.status === 'aberta' ? 'Aberta' : 'Fechada'} · ${c.itens ?? 'sem itens seus'}`}
                      valor={<Dinheiro valor={Number(c.valor)} />}
                      // Comanda de colega mostra o total dele: só abre a própria.
                      para={c.minha ? `/comandas/${c.id}` : undefined}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Minha meta">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Minha meta</h2>
            {d.metas.length === 0 ? (
              <p className="py-4 text-aco-forte">Nenhuma meta para você neste dia.</p>
            ) : (
              <ul className="divide-y divide-linha">
                {d.metas.map((m) => <Meta key={m.id} meta={m} />)}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Meta({ meta: m }: { meta: MetaDoDia }) {
  const reais = m.tipo === 'faturamento' || m.tipo === 'ticket';
  const medida = (v: number) => (reais ? formatarDinheiro(Number(v)) : `${Number(v).toLocaleString('pt-BR')} un.`);
  const nome = m.tipo === 'servico' && m.servico ? m.servico : TIPOS[m.tipo] ?? m.tipo;
  const pct = Math.min(100, Math.floor((Number(m.atual) * 100) / Number(m.alvo)));
  return (
    <li className="py-4">
      <p className="break-words font-semibold">{nome} até {dia(m.fim)}</p>
      <div role="progressbar" aria-label={nome} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-4 overflow-hidden rounded border border-aco bg-branco">
        <div className={`h-full ${m.atingida ? 'bg-verde-caixa' : 'bg-azul-poste'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1">
        {medida(m.atual)} de {medida(m.alvo)}.{' '}
        {m.atingida ? <strong className="text-verde-caixa">Meta batida.</strong> : <strong>Faltam {medida(m.falta).replace(/\.$/, '')}.</strong>}
      </p>
      {Number(m.premio) > 0 && <p className="text-apoio text-aco-forte">Prêmio de {formatarDinheiro(Number(m.premio))}</p>}
    </li>
  );
}
