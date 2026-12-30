import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, ListraPoste, Passos, Selecao, formatarDinheiro, type EstadoPasso } from '../../componentes/kit';
import { apagarConcorrente, gravarConcorrente, type DadosMentor, type Preco as Comparacao } from '../../lib/dados/mentor';
import { SERVICOS_PADRAO, carregarPesquisa, gravarCidade, lerColeta, pesquisarPrecos, type Coleta } from '../../lib/dados/precos';
import { useAcao, useConsulta } from '../../lib/dados/util';
import { dataBr, dec } from './indicadores';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const NIVEL: Record<string, string> = { popular: 'populares', intermediaria: 'intermediárias', premium: 'premium' };
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const dia = (instante: string) => new Date(instante).toLocaleDateString('pt-BR');

export default function Preco({ barbeariaId, dados, onMudou }: { barbeariaId: string; dados: DadosMentor; onMudou: () => void }) {
  return (
    <section className="flex flex-col gap-4 border-t border-linha pt-4">
      <h2 className="font-placa text-titulo font-semibold">Preço na região</h2>
      <Pesquisa barbeariaId={barbeariaId} p={dados.mes.preco} onMudou={onMudou} />
      <Concorrentes barbeariaId={barbeariaId} lista={dados.concorrentes} onMudou={onMudou} />
    </section>
  );
}

function Pesquisa({ barbeariaId, p, onMudou }: { barbeariaId: string; p: Comparacao; onMudou: () => void }) {
  const consulta = useConsulta(() => carregarPesquisa(barbeariaId), [barbeariaId]);
  // Estado mais novo da coleta enquanto ela anda.
  const [aoVivo, setAoVivo] = useState<Coleta | null>(null);
  const [erroAndamento, setErroAndamento] = useState<string | null>(null);
  const coleta = aoVivo ?? consulta.dados?.coleta ?? null;
  const rodando = coleta?.status === 'rodando';
  const refez = useRef(false);

  const pesquisar = useAcao(async () => {
    await pesquisarPrecos(barbeariaId);
    const nova = await lerColeta(barbeariaId);
    setAoVivo(nova);
    // reaproveitada: já está pronta
    if (nova?.status === 'concluida') { consulta.recarregar(); onMudou(); }
  });

  useEffect(() => {
    if (!rodando) return;
    let ativo = true;
    let espera: number;
    const olhar = async () => {
      try {
        const c = await lerColeta(barbeariaId);
        if (!ativo) return;
        setErroAndamento(null);
        setAoVivo(c);
        if (c?.status !== 'rodando') { consulta.recarregar(); onMudou(); return; }
      } catch {
        if (ativo) setErroAndamento('Sem internet para acompanhar. A pesquisa continua.');
      }
      if (ativo) espera = window.setTimeout(olhar, 2000);
    };
    espera = window.setTimeout(olhar, 2000);
    return () => { ativo = false; window.clearTimeout(espera); };
    // recarregar e onMudou não mudam o que se acompanha
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodando, barbeariaId]);

  // refaz sozinha quando a última tem mais de 30 dias
  useEffect(() => {
    if (!coleta?.vencida || refez.current) return;
    refez.current = true;
    void pesquisar.executar();
  }, [coleta?.vencida, pesquisar]);

  const d = consulta.dados;
  if (!d) {
    return consulta.erro
      ? <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>
      : <ListraPoste andando rotulo="Carregando os preços da região" />;
  }
  if (!d.cidade || !d.uf) return <Cidade barbeariaId={barbeariaId} onSalvo={() => { consulta.recarregar(); onMudou(); }} />;

  return (
    <div className="flex flex-col gap-4">
      {consulta.erro && <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>}
      <p>Seu corte: <strong>{p.meu_preco === null ? 'sem serviço de corte cadastrado' : formatarDinheiro(p.meu_preco)}</strong></p>
      {rodando && <Andamento coleta={coleta} cidade={d.cidade} erro={erroAndamento} />}
      {p.situacao !== 'ok' ? (
        !rodando && (
          <Aviso>
            Amostra insuficiente: há {p.amostra} de {p.minimo ?? 5} preços de barbearias. Sem isso a Fran não diz se você está caro ou barato. Pesquise ou cadastre os preços que você conhece.
          </Aviso>
        )
      ) : (
        <Resultado p={p} cidade={d.cidade} />
      )}
      {d.outros.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {d.outros.map((o) => (
            <li key={o.servico} className="flex justify-between gap-4 py-2">
              <span className="min-w-0">
                <span className="block font-semibold first-letter:uppercase">{SERVICOS_PADRAO[o.servico]}</span>
                <span className="block text-apoio text-aco-forte">{o.preco.amostra} barbearias, entre {formatarDinheiro(o.preco.faixa_min!)} e {formatarDinheiro(o.preco.faixa_max!)}</span>
              </span>
              <span className="shrink-0 font-placa text-corpo">{formatarDinheiro(o.preco.preco_do_meio!)}</span>
            </li>
          ))}
        </ul>
      )}
      {!rodando && coleta && (
        coleta.status === 'falhou'
          ? <Aviso tipo="erro">{coleta.mensagem}</Aviso>
          : (
            <p className="text-apoio text-aco-forte">
              Última pesquisa em {dia(coleta.concluida_em!)}: {plural(coleta.encontradas, 'barbearia', 'barbearias')} em {plural(coleta.paginas, 'página', 'páginas')}. Ela se refaz depois de 30 dias, quando você abrir esta tela.
              {coleta.mensagem && ` ${coleta.mensagem}`}
            </p>
          )
      )}
      {pesquisar.erro && <Aviso tipo="erro">{pesquisar.erro}</Aviso>}
      {!rodando && (!coleta || coleta.status === 'falhou' || coleta.vencida) && (
        <Botao variante="secundario" largo carregando={pesquisar.executando} onClick={() => void pesquisar.executar()}>
          {pesquisar.executando ? 'Começando…' : `Pesquisar preços em ${d.cidade}`}
        </Botao>
      )}
    </div>
  );
}

const ETAPAS = ['cidade', 'servicos', 'vizinhas', 'calculando'] as const;

function Andamento({ coleta, cidade, erro }: { coleta: Coleta; cidade: string; erro: string | null }) {
  const atual = ETAPAS.indexOf(coleta.etapa);
  const rotulos = [`Procurando barbearias em ${cidade}`, 'Procurando mais tabelas de preço', 'Cidades vizinhas, se faltar preço', 'Calculando'];
  const estado = (i: number): EstadoPasso => (i < atual ? 'feito' : i === atual ? 'fazendo' : 'aguardando');
  return (
    <div className="flex flex-col gap-2">
      <Passos rotulo="Pesquisando os preços" passos={rotulos.map((rotulo, i) => ({ rotulo, estado: estado(i) }))} />
      <p role="status">
        {plural(coleta.encontradas, 'barbearia encontrada', 'barbearias encontradas')} em {plural(coleta.paginas, 'página', 'páginas')}. Leva até uns 2 minutos.
      </p>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </div>
  );
}

function Resultado({ p, cidade }: { p: Comparacao; cidade: string }) {
  const fontes = p.fontes ?? [];
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="text-apoio text-aco-forte">Preço do meio do corte</p>
        <p className="font-placa text-titulo font-semibold">{formatarDinheiro(p.preco_do_meio!)}</p>
      </div>
      <p>Metade das barbearias cobra entre {formatarDinheiro(p.faixa_min!)} e {formatarDinheiro(p.faixa_max!)}.</p>
      {p.diferenca_pct !== undefined && (
        <p className="font-semibold">{Math.round(p.diferenca_pct) === 0 ? 'Você está no preço do meio.' : `Você está ${dec(Math.abs(p.diferenca_pct), 0)}% ${p.diferenca_pct < 0 ? 'abaixo' : 'acima'}.`}</p>
      )}
      {Boolean(p.vizinhas?.length) && <p>Há poucas em {cidade}, então entraram as vizinhas: {p.vizinhas!.join(', ')}.</p>}
      {p.bairro && <p>No seu bairro ({p.bairro.nome}), o meio é {formatarDinheiro(p.bairro.preco_do_meio)} ({p.bairro.amostra} barbearias).</p>}
      {p.nivel && <p>Entre as {NIVEL[p.nivel.nome]} (sua faixa de preço), o meio é {formatarDinheiro(p.nivel.preco_do_meio)} ({p.nivel.amostra} barbearias).</p>}
      <p className="text-apoio text-aco-forte">
        {p.amostra} barbearias{Boolean(p.informados_pelo_dono) && `, ${p.informados_pelo_dono} informadas por você`}.
        {p.coletado_ate && ` Coletas de ${dataBr(p.coletado_de!)} a ${dataBr(p.coletado_ate)}.`}
      </p>
      {Boolean(p.estimativa_mais_5_reais_mes) && <p>Subindo R$ 5: cerca de {formatarDinheiro(p.estimativa_mais_5_reais_mes!)} a mais por mês (estimativa pelos cortes dos últimos 30 dias, se ninguém deixar de vir).</p>}
      {fontes.length > 0 && (
        <details>
          <summary className="min-h-12 cursor-pointer py-2 font-semibold text-azul-poste">Ver as fontes ({fontes.length})</summary>
          <ul className="divide-y divide-linha border-y border-linha">
            {fontes.filter((f) => /^https?:\/\//i.test(f)).map((f) => (
              <li key={f}>
                <a href={f} target="_blank" rel="noopener noreferrer nofollow" className="flex min-h-12 items-center break-all py-2 text-apoio text-azul-poste underline">{f.replace(/^https?:\/\/(www\.)?/i, '')}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Cidade({ barbeariaId, onSalvo }: { barbeariaId: string; onSalvo: () => void }) {
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const gravar = useAcao(async () => {
    await gravarCidade(barbeariaId, cidade, uf);
    onSalvo();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (cidade.trim() && uf) void gravar.executar(); }} className="flex flex-col gap-2">
      <p>Em que cidade fica a barbearia? Sem isso não dá para comparar preços.</p>
      <Campo rotulo="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} />
      <Selecao rotulo="Estado" vazio="Escolha" opcoes={UFS.map((s) => ({ valor: s, rotulo: s }))} value={uf} onChange={(e) => setUf(e.target.value)} />
      {gravar.erro && <Aviso tipo="erro">{gravar.erro}</Aviso>}
      <Botao type="submit" variante="secundario" largo disabled={!cidade.trim() || !uf} carregando={gravar.executando}>Guardar cidade</Botao>
    </form>
  );
}

const CAMPOS = [['corte', 'Preço do corte lá'], ['barba', 'Barba lá (opcional)'], ['corte_barba', 'Corte e barba lá (opcional)']] as const;

function Concorrentes({ barbeariaId, lista, onMudou }: { barbeariaId: string; lista: DadosMentor['concorrentes']; onMudou: () => void }) {
  const [nome, setNome] = useState('');
  const [precos, setPrecos] = useState<Record<string, number | null>>({});
  const preenchidos = Object.fromEntries(Object.entries(precos).filter(([, v]) => v)) as Record<string, number>;
  const temPreco = Object.keys(preenchidos).length > 0;
  const gravar = useAcao(async () => {
    await gravarConcorrente(barbeariaId, nome, preenchidos);
    setNome('');
    setPrecos({});
    onMudou();
  });
  const apagar = useAcao(async (id: string) => {
    await apagarConcorrente(id);
    onMudou();
  });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (nome.trim() && temPreco) void gravar.executar();
  };

  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold">Barbearias que você conhece</h3>
      {lista.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {lista.map((c) => {
            const v = c.precos as Record<string, number>;
            const texto = Object.entries(v).map(([s, n]) => `${SERVICOS_PADRAO[s] ?? s} ${formatarDinheiro(n)}`).join(', ');
            return (
              <li key={c.id} className="flex items-center justify-between gap-4 py-1">
                <span className="min-w-0">
                  <span className="block break-words">{c.nome}</span>
                  <span className="block text-apoio text-aco-forte">{texto || 'sem preço'}</span>
                </span>
                <Botao variante="texto" disabled={apagar.executando} aria-label={`Tirar ${c.nome}`} onClick={() => void apagar.executar(c.id)}>Tirar</Botao>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={enviar} className="flex flex-col gap-2">
        <Campo rotulo="Nome da barbearia" value={nome} onChange={(e) => setNome(e.target.value)} />
        {CAMPOS.map(([chave, rotulo]) => (
          <Campo key={chave} tipo="dinheiro" rotulo={rotulo} valor={precos[chave] ?? null} onValor={(v) => setPrecos((a) => ({ ...a, [chave]: v }))} />
        ))}
        {(gravar.erro || apagar.erro) && <Aviso tipo="erro">{gravar.erro || apagar.erro}</Aviso>}
        <Botao type="submit" variante="secundario" largo disabled={!nome.trim() || !temPreco} carregando={gravar.executando}>
          {gravar.executando ? 'Salvando…' : 'Guardar preços'}
        </Botao>
      </form>
    </div>
  );
}
