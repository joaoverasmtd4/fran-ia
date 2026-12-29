import { useState } from 'react';
import { Aviso, Botao, Folha, formatarDinheiro, Linha, ListraPoste } from '../../componentes/kit';
import { paraCentavos, useAcao } from '../../lib/dados';
import { alterarAssinatura, dataBr, type Movimento } from '../../lib/dados/clube';
import { Falta, Secao } from './comum';
import type { Pedido } from './Vender';

const SITUACAO: Record<string, string> = {
  pendente: 'aguardando 1º pagamento', ativa: 'ativa', atrasada: 'atrasada', suspensa: 'suspensa', pausada: 'pausada', cancelada: 'cancelada',
};

export default function ClientesClube({ mov, gestor, onPedido, onMudou }: {
  mov: Movimento; gestor: boolean; onPedido: (p: Pedido) => void; onMudou: () => void;
}) {
  const [aberta, setAberta] = useState<Movimento['assinaturas'][number] | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const mudar = useAcao(async (id: string, s: 'pausada' | 'ativa' | 'cancelada') => {
    await alterarAssinatura(id, s);
    setAberta(null);
    onMudou();
  });
  const ativas = mov.assinaturas.filter((a) => a.status === 'ativa').length;
  return (
    <div className="flex flex-col gap-6">
      <Secao titulo={`Assinantes (${ativas} ${ativas === 1 ? 'ativo' : 'ativos'})`}>
        {mov.assinaturas.length === 0 ? <Falta>Nenhum assinante ainda. Venda o primeiro plano.</Falta> : (
          <ul className="divide-y divide-linha border-b border-linha">
            {mov.assinaturas.map((a) => (
              <li key={a.id}>
                <Linha titulo={a.cliente?.nome ?? 'Cliente'}
                  apoio={`${a.plano?.nome ?? ''}: ${SITUACAO[a.status] ?? a.status}${a.valido_ate ? `, pago até ${dataBr(a.valido_ate)}` : ''}`}
                  onClick={a.status === 'cancelada' ? undefined : () => { mudar.limparErro(); setConfirmar(false); setAberta(a); }} />
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Secao titulo="Saldos de pacote">
        {mov.saldos.length === 0 ? <Falta>Nenhum pacote vendido ainda.</Falta> : (
          <ul className="divide-y divide-linha border-b border-linha">
            {mov.saldos.map((s) => (
              <li key={s.id}>
                <Linha titulo={s.cliente?.nome ?? 'Cliente'} apoio={`${s.pacote?.nome ?? ''}, vence ${dataBr(s.expira_em)}`}
                  valor={<span className="font-placa text-preco">{s.saldo} de {s.pacote?.qtd}</span>} />
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Secao titulo="Vales-presente">
        {mov.vales.length === 0 ? <Falta>Nenhum vale vendido ainda.</Falta> : (
          <ul className="divide-y divide-linha border-b border-linha">
            {mov.vales.map((v) => (
              <li key={v.id}>
                <Linha titulo={v.codigo}
                  apoio={[v.presenteado && `para ${v.presenteado}`,
                    v.status === 'pendente' ? 'não pago: toque para receber' : v.status === 'cancelado' ? 'cancelado' : `vence ${dataBr(v.expira_em)}`,
                  ].filter(Boolean).join(', ')}
                  valor={v.status === 'ativo' ? `${formatarDinheiro(v.saldo)} de ${formatarDinheiro(v.valor)}` : formatarDinheiro(v.valor)}
                  onClick={v.status === 'pendente'
                    ? () => onPedido({ tipo: 'vale-pendente', valeId: v.id, nome: `Vale ${v.codigo}`, valorCentavos: paraCentavos(v.valor) })
                    : undefined} />
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Folha aberta={aberta !== null} titulo="Assinatura" onFechar={() => !mudar.executando && setAberta(null)}>
        {aberta && (
          <div className="flex flex-col gap-3">
            <p><strong>{aberta.cliente?.nome}</strong>, {aberta.plano?.nome}: {SITUACAO[aberta.status]}</p>
            <Botao largo disabled={mudar.executando} onClick={() => {
              const a = aberta;
              setAberta(null);
              onPedido({ tipo: 'mensalidade', assinaturaId: a.id, nome: `${a.cliente?.nome}, ${a.plano?.nome}`, valorCentavos: paraCentavos(a.plano?.preco) });
            }}>Receber mensalidade</Botao>
            {gestor ? (
              <>
                <Botao variante="secundario" largo carregando={mudar.executando}
                  onClick={() => void mudar.executar(aberta.id, aberta.status === 'pausada' ? 'ativa' : 'pausada')}>
                  {aberta.status === 'pausada' ? 'Reativar' : 'Pausar'}
                </Botao>
                <Botao variante={confirmar ? 'perigo' : 'texto'} largo={confirmar} disabled={mudar.executando}
                  onClick={() => (confirmar ? void mudar.executar(aberta.id, 'cancelada') : setConfirmar(true))}>
                  {confirmar ? 'Confirmar cancelamento' : 'Cancelar assinatura'}
                </Botao>
              </>
            ) : <p className="text-aco-forte">Pausar e cancelar é só com dono ou gerente.</p>}
            {mudar.executando && <ListraPoste andando rotulo="Salvando" />}
            {mudar.erro && <Aviso tipo="erro">{mudar.erro}</Aviso>}
          </div>
        )}
      </Folha>
    </div>
  );
}
