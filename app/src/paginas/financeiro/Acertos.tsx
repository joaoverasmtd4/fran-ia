import { useState } from 'react';
import { Aviso, Botao, Dinheiro, Folha, Vazio, formatarDinheiro } from '../../componentes/kit';
import { useBarbeiros } from '../../lib/dados/equipe';
import { hojeNoFuso, novoIdTentativa, useAcao, useConsulta } from '../../lib/dados/util';
import {
  fecharComissao, listarFechamentos, listarValesAbertos, previaComissao, responderVale,
  type Fechamento, type Previa, type Vale,
} from '../../lib/dados/financeiro';
import { Carregando } from '../cliente/comum';
import { CampoData, Conta, Itens, dia } from './comum';
import NovoVale from './Vale';

type Barbeiro = { id: string; nome: string; modelo: string; ativo: boolean };

export default function Acertos({ barbeariaId, fuso }: { barbeariaId: string; fuso: string }) {
  const hoje = hojeNoFuso(fuso);
  const [fim, setFim] = useState(hoje);
  // O início só muda salário e aluguel; comissão em aberto entra toda até a data final.
  const inicio = fim ? `${fim.slice(0, 7)}-01` : '';
  const barbeiros = useBarbeiros(barbeariaId);
  const vales = useConsulta(() => listarValesAbertos(barbeariaId), [barbeariaId]);
  const fechados = useConsulta(() => listarFechamentos(barbeariaId), [barbeariaId]);
  const [versao, setVersao] = useState(0);
  const [pago, setPago] = useState<string | null>(null);

  function mudou() {
    setVersao((v) => v + 1);
    vales.recarregar();
    fechados.recarregar();
  }

  const nome = (id: string) => barbeiros.dados?.find((b) => b.id === id)?.nome ?? 'Barbeiro';

  return (
    <div className="flex flex-col gap-6">
      <CampoData rotulo="Acertar até" valor={fim} onValor={(v) => { setFim(v); setPago(null); }} />
      {pago && <Aviso tipo="sucesso">{pago}</Aviso>}
      {barbeiros.erro && <Aviso tipo="erro" onTentar={barbeiros.recarregar}>{barbeiros.erro}</Aviso>}
      {vales.erro && <Aviso tipo="erro" onTentar={vales.recarregar}>{vales.erro}</Aviso>}
      {!barbeiros.dados ? (
        barbeiros.carregando && <Carregando texto="Carregando a equipe…" />
      ) : barbeiros.dados.length === 0 ? (
        <Vazio titulo="Nenhum barbeiro" texto="Cadastre a equipe para acertar comissões." acao={<Botao para="/mais/equipe">Cadastrar equipe</Botao>} />
      ) : !fim ? (
        <Aviso tipo="erro">Escolha a data do acerto.</Aviso>
      ) : (
        barbeiros.dados.map((b) => (
          <Cartao
            key={b.id}
            barbeiro={b}
            inicio={inicio}
            fim={fim}
            fuso={fuso}
            versao={versao}
            vales={(vales.dados ?? []).filter((v) => v.barbeiro_id === b.id)}
            onMudou={mudou}
            onPago={setPago}
          />
        ))
      )}

      <section aria-label="Acertos anteriores">
        <h2 className="border-b-2 border-tinta pb-1 font-semibold">Acertos anteriores</h2>
        {fechados.erro ? (
          <Aviso tipo="erro" onTentar={fechados.recarregar}>{fechados.erro}</Aviso>
        ) : !fechados.dados ? (
          <Carregando texto="Carregando…" />
        ) : fechados.dados.length === 0 ? (
          <p className="py-4 text-aco-forte">Nenhum acerto pago ainda. O primeiro aparece aqui.</p>
        ) : (
          <Fechamentos lista={fechados.dados} fuso={fuso} nome={nome} />
        )}
      </section>
    </div>
  );
}

export function Fechamentos({ lista, fuso, nome }: { lista: Fechamento[]; fuso: string; nome?: (id: string) => string }) {
  return (
    <ul className="divide-y divide-linha border-b border-linha">
      {lista.map((f) => (
        <li key={f.id}>
          <details>
            <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2">
              <span className="min-w-0">
                <span className="block break-words font-semibold">
                  {nome ? nome(f.barbeiro_id) : `Acerto até ${dia(f.fim)}`}
                </span>
                <span className="block text-apoio text-aco-forte">
                  Pago em {new Intl.DateTimeFormat('pt-BR', { timeZone: fuso }).format(new Date(f.pago_em))} · até {dia(f.fim)}
                </span>
              </span>
              <Dinheiro valor={Number(f.liquido)} />
            </summary>
            <dl className="border-l-4 border-linha pl-4">
              <Conta rotulo="Comissão" valor={f.comissao} />
              <Conta rotulo="Gorjetas" valor={f.gorjetas} />
              {Number(f.salario) > 0 && <Conta rotulo="Salário" valor={f.salario} />}
              {Number(f.aluguel) > 0 && <Conta rotulo="Aluguel (desconta)" valor={f.aluguel} />}
              <Conta rotulo="Vales (desconta)" valor={f.vales} />
              <Conta total rotulo="Líquido" valor={f.liquido} />
            </dl>
            <Botao variante="texto" para={`/mais/recibo/${f.id}`}>Ver recibo para imprimir</Botao>
          </details>
        </li>
      ))}
    </ul>
  );
}

function temOQuePagar(p: Previa): boolean {
  return p.quantidade > 0 || Number(p.premios) !== 0 || Number(p.salario) !== 0 || Number(p.aluguel) !== 0;
}

type PropsCartao = {
  barbeiro: Barbeiro; inicio: string; fim: string; fuso: string; versao: number; vales: Vale[];
  onMudou: () => void; onPago: (texto: string) => void;
};

function Cartao({ barbeiro, inicio, fim, fuso, versao, vales, onMudou, onPago }: PropsCartao) {
  const previa = useConsulta(() => previaComissao(barbeiro.id, inicio, fim), [barbeiro.id, inicio, fim]);
  const [vista, setVista] = useState(versao);
  if (vista !== versao) {
    setVista(versao);
    previa.recarregar();
  }
  // Um id por confirmação aberta: repetir o toque não paga duas vezes.
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [novoVale, setNovoVale] = useState(false);
  const [respondendo, setRespondendo] = useState<string | null>(null);
  const p = previa.dados;

  const pagar = useAcao(async (id: string) => {
    const liquido = Number(p!.liquido);
    await fecharComissao(barbeiro.id, inicio, fim, id);
    setConfirmando(null);
    onPago(
      liquido < 0 && barbeiro.modelo === 'aluguel'
        ? `Acerto de ${barbeiro.nome} fechado: ${barbeiro.nome} deve ${formatarDinheiro(-liquido)}.`
        : `Acerto de ${barbeiro.nome} pago: ${formatarDinheiro(Math.max(0, liquido))}.`,
    );
    onMudou();
  });
  const responder = useAcao(async (vale: string, aprovar: boolean) => {
    setRespondendo(`${vale}:${aprovar}`);
    await responderVale(vale, aprovar);
    onMudou();
  });

  const pendentes = vales.filter((v) => v.status === 'pendente');
  const aprovados = vales.filter((v) => v.status === 'aprovado');
  // Inativo sem nada em aberto não precisa aparecer.
  if (!barbeiro.ativo && p && !temOQuePagar(p) && vales.length === 0) return null;
  const liquido = Number(p?.liquido ?? 0);

  return (
    <section aria-label={`Acerto de ${barbeiro.nome}`} className="border-t-2 border-tinta pt-2">
      <div className="flex items-center justify-between gap-4">
        <h2 className="min-w-0 break-words font-placa text-titulo font-semibold">{barbeiro.nome}</h2>
        {p && <Dinheiro valor={liquido} tamanho="g" tom={liquido < 0 ? 'vermelho' : 'tinta'} />}
      </div>
      {previa.erro && <Aviso tipo="erro" onTentar={previa.recarregar}>{previa.erro}</Aviso>}
      {!p ? (
        previa.carregando && <Carregando texto="Calculando…" />
      ) : (
        <>
          {!temOQuePagar(p) ? (
            <p className="text-aco-forte">Nada em aberto até {dia(fim)}.</p>
          ) : (
            <>
              <Resumo previa={p} />
              <details>
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-azul-poste">
                  Ver os itens ({p.itens.length})
                </summary>
                <Itens itens={p.itens} fuso={fuso} />
              </details>
            </>
          )}
          {aprovados.length > 0 && (
            <p className="text-apoio text-aco-forte">
              Vales em aberto: {aprovados.map((v) => `${formatarDinheiro(Number(v.valor))} em ${dia(v.data)}${v.motivo ? ` (${v.motivo})` : ''}`).join('; ')}
            </p>
          )}
          {pendentes.map((v) => (
            <div key={v.id} className="my-2 border-l-4 border-azul-poste pl-4">
              <p className="break-words">
                Pediu vale de <strong>{formatarDinheiro(Number(v.valor))}</strong>
                {v.motivo ? `: ${v.motivo}` : ''}
              </p>
              <div className="mt-1 flex gap-2">
                <Botao variante="secundario" carregando={responder.executando && respondendo === `${v.id}:true`} onClick={() => void responder.executar(v.id, true)}>
                  Aprovar vale
                </Botao>
                <Botao variante="texto" carregando={responder.executando && respondendo === `${v.id}:false`} onClick={() => void responder.executar(v.id, false)}>
                  Recusar
                </Botao>
              </div>
            </div>
          ))}
          {responder.erro && <Aviso tipo="erro">{responder.erro}</Aviso>}
          <div className="mt-2 flex flex-wrap gap-2">
            {temOQuePagar(p) && (
              <Botao onClick={() => { pagar.limparErro(); previa.recarregar(); setConfirmando(novoIdTentativa()); }}>Pagar</Botao>
            )}
            {barbeiro.ativo && (
              <Botao variante="secundario" onClick={() => setNovoVale(true)}>
                Lançar vale
              </Botao>
            )}
          </div>
        </>
      )}

      <Folha aberta={confirmando !== null} titulo={`Pagar ${barbeiro.nome}`} onFechar={() => setConfirmando(null)}>
        {p && confirmando && (
          <div className="flex flex-col gap-4">
            <Resumo previa={p} />
            {liquido < 0 && (
              <p>
                {barbeiro.modelo === 'aluguel'
                  ? `O aluguel passa do ganho: ${barbeiro.nome} deve ${formatarDinheiro(-liquido)}.`
                  : `Os vales passam do ganho: nada a pagar agora e ${formatarDinheiro(-liquido)} fica para o próximo acerto.`}
              </p>
            )}
            <p className="text-aco-forte">Os itens até {dia(fim)} ficam travados como pagos.</p>
            {pagar.erro && <Aviso tipo="erro">{pagar.erro}</Aviso>}
            <Botao largo carregando={pagar.executando || previa.carregando} onClick={() => void pagar.executar(confirmando)}>
              {liquido < 0 ? 'Confirmar acerto' : `Confirmar pagamento de ${formatarDinheiro(liquido)}`}
            </Botao>
          </div>
        )}
      </Folha>

      <Folha aberta={novoVale} titulo={`Vale para ${barbeiro.nome}`} onFechar={() => setNovoVale(false)}>
        <NovoVale barbeiroId={barbeiro.id} pedido={false} onPronto={() => { setNovoVale(false); onMudou(); }} />
      </Folha>
    </section>
  );
}

function Resumo({ previa }: { previa: Previa }) {
  return (
    <dl>
      <Conta rotulo={Number(previa.premios) > 0 ? `Comissão (com ${formatarDinheiro(Number(previa.premios))} de prêmio)` : 'Comissão'} valor={previa.comissao} />
      <Conta rotulo="Gorjetas" valor={previa.gorjetas} />
      {Number(previa.salario) > 0 && <Conta rotulo="Salário" valor={previa.salario} />}
      {Number(previa.aluguel) > 0 && <Conta rotulo="Aluguel (desconta)" valor={previa.aluguel} />}
      <Conta rotulo="Vales (desconta)" valor={previa.vales} />
      <Conta total rotulo="Líquido" valor={previa.liquido} />
    </dl>
  );
}
