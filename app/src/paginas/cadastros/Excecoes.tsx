import { useState, type FormEvent } from 'react';
import { Aviso, Bolinha, Botao, Caixinha, Campo, Linha, formatarDinheiro } from '../../componentes/kit';
import { useBarbeiros } from '../../lib/dados/equipe';
import { removerExcecao, useExcecoesServico } from '../../lib/dados/servicos';
import { centavosParaReais, chamar, cliente, executarSemRetorno, paraCentavos, useAcao } from '../../lib/dados/util';
import CampoCentavos from './CampoCentavos';
import { Carregando, Falha } from './comum';
import { ERRO_DURACAO, lerDuracao } from './campos';
import type { Servico } from './FormServico';

type Excecao = NonNullable<ReturnType<typeof useExcecoesServico>['dados']>[number];

function resumo(servico: Servico, ex: Excecao | undefined): string {
  if (!ex) return 'Preço e duração padrão';
  if (!ex.faz) return 'Não faz este serviço';
  const preco = ex.preco ?? servico.preco;
  return `${formatarDinheiro(preco)}, ${ex.duracao_min ?? servico.duracao_min} min`;
}

function FormExcecao({ barbeariaId, servico, barbeiroId, excecao, onSalvo }: {
  barbeariaId: string;
  servico: Servico;
  barbeiroId: string;
  excecao: Excecao | undefined;
  onSalvo: () => void;
}) {
  const [faz, setFaz] = useState(excecao?.faz ?? true);
  const [preco, setPreco] = useState<number | null>(excecao?.preco == null ? null : paraCentavos(excecao.preco));
  const [duracao, setDuracao] = useState(excecao?.duracao_min == null ? '' : String(excecao.duracao_min));
  const [tentou, setTentou] = useState(false);
  const min = lerDuracao(duracao);

  // Grava sem tocar em comissao_pct (coluna protegida): a comissão já definida continua.
  const salvar = useAcao(async () => {
    if (faz && min === undefined) return;
    const campos = {
      faz,
      preco: faz && preco !== null ? centavosParaReais(preco) : null,
      duracao_min: faz ? (min ?? null) : null,
    };
    if (excecao) {
      await executarSemRetorno(cliente().from('servico_barbeiro').update(campos).eq('id', excecao.id));
    } else {
      await chamar(
        cliente()
          .from('servico_barbeiro')
          .insert({ barbearia_id: barbeariaId, servico_id: servico.id, barbeiro_id: barbeiroId, ...campos })
          .select('id'),
      );
    }
    onSalvo();
  });
  const voltar = useAcao(async () => {
    if (!excecao) return;
    await removerExcecao(excecao.id);
    onSalvo();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4 pb-4">
      <Caixinha rotulo="Não faz este serviço" checked={!faz} onChange={(e) => setFaz(!e.target.checked)} />
      {faz && (
        <div className="grid grid-cols-2 gap-4">
          <CampoCentavos rotulo="Preço dele" centavos={preco} onCentavos={setPreco} />
          <Campo rotulo="Duração (min)" inputMode="numeric" value={duracao} onChange={(e) => setDuracao(e.target.value)} erro={tentou && min === undefined ? ERRO_DURACAO : null} />
        </div>
      )}
      {faz && <p className="text-apoio text-aco-forte">Em branco, vale o padrão do serviço.</p>}
      {(salvar.erro || voltar.erro) && <Aviso tipo="erro">{salvar.erro ?? voltar.erro}</Aviso>}
      <Botao type="submit" variante="secundario" carregando={salvar.executando} disabled={voltar.executando}>
        {salvar.executando ? 'Salvando…' : 'Salvar exceção'}
      </Botao>
      {excecao && (
        <Botao variante="texto" carregando={voltar.executando} disabled={salvar.executando} onClick={() => void voltar.executar()}>
          Voltar ao padrão
        </Botao>
      )}
    </form>
  );
}

export default function Excecoes({ barbeariaId, servico }: { barbeariaId: string; servico: Servico }) {
  const barbeiros = useBarbeiros(barbeariaId, false);
  const excecoes = useExcecoesServico(barbeariaId, servico.id);
  const [aberto, setAberto] = useState<string | null>(null);
  const erro = barbeiros.erro ?? excecoes.erro;

  return (
    <section aria-labelledby="titulo-excecoes" className="mt-6 border-t border-linha pt-4">
      <h3 id="titulo-excecoes" className="font-placa text-corpo font-semibold">
        Diferente para algum barbeiro
      </h3>
      {erro ? (
        <Falha erro={erro} onTentar={() => { barbeiros.recarregar(); excecoes.recarregar(); }} />
      ) : !barbeiros.dados || !excecoes.dados ? (
        <Carregando texto="Carregando os barbeiros…" />
      ) : barbeiros.dados.length === 0 ? (
        <p className="text-aco-forte">Nenhum barbeiro ativo.</p>
      ) : (
        <ul className="divide-y divide-linha">
          {barbeiros.dados.map((b) => {
            const ex = excecoes.dados?.find((e) => e.barbeiro_id === b.id);
            return (
              <li key={b.id}>
                <Linha
                  inicio={<Bolinha nome={b.nome} cor={b.cor} tamanho="p" />}
                  titulo={b.nome}
                  apoio={resumo(servico, ex)}
                  valor={<span className="text-apoio font-semibold text-azul-poste">{aberto === b.id ? 'Recolher' : 'Mudar'}</span>}
                  onClick={() => setAberto(aberto === b.id ? null : b.id)}
                  aria-expanded={aberto === b.id}
                />
                {aberto === b.id && (
                  <FormExcecao
                    barbeariaId={barbeariaId}
                    servico={servico}
                    barbeiroId={b.id}
                    excecao={ex}
                    onSalvo={() => { setAberto(null); excecoes.recarregar(); }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
