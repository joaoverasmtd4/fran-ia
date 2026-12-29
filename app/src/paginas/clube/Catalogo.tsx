import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Folha, formatarDinheiro, Linha, Selecao } from '../../componentes/kit';
import { novoIdTentativa, paraCentavos, useAcao, useServicos } from '../../lib/dados';
import { salvarPacote, salvarPlano, type Beneficios, type Catalogo, type Pacote, type Plano, type Repasse } from '../../lib/dados/clube';
import { CLASSE_ROTULO } from '../../componentes/kit/campoBase';
import { DIAS, EscolhaServicos, Falta, Numero, Secao } from './comum';

type Servicos = { id: string; nome: string; ativo: boolean }[];

function FormPlano({ plano, barbeariaId, servicos, onSalvo }: { plano: Plano | null; barbeariaId: string; servicos: Servicos; onSalvo: () => void }) {
  const b = (plano?.beneficios ?? { servicos: [] }) as unknown as Beneficios;
  const r = (plano?.repasse_barbeiro ?? { modelo: 'fixo', valor: 0 }) as unknown as Repasse;
  const [id] = useState(() => plano?.id ?? novoIdTentativa());
  const [nome, setNome] = useState(plano?.nome ?? '');
  const [preco, setPreco] = useState<number | null>(plano?.preco ?? null);
  const [periodicidade, setPeriodicidade] = useState(plano?.periodicidade ?? 'mensal');
  const [ids, setIds] = useState<string[]>(b.servicos);
  const [limite, setLimite] = useState(b.limite ? String(b.limite) : '');
  const [periodo, setPeriodo] = useState(b.periodo ?? 'mes');
  const [dias, setDias] = useState<number[]>(b.dias ?? [0, 1, 2, 3, 4, 5, 6]);
  const [inicio, setInicio] = useState(b.inicio ?? '');
  const [fim, setFim] = useState(b.fim ?? '');
  const [modelo, setModelo] = useState(r.modelo);
  const [repValor, setRepValor] = useState<number | null>(r.modelo === 'fixo' ? r.valor : null);
  const [pct, setPct] = useState(r.modelo === 'pote' ? String(r.pct) : '');
  const [ativo, setAtivo] = useState(plano?.ativo ?? true);
  const [falta, setFalta] = useState<string | null>(null);

  const salvar = useAcao(async () => {
    await salvarPlano({
      id, barbearia_id: barbeariaId, nome: nome.trim(), preco: paraCentavos(preco) / 100, periodicidade, ativo,
      beneficios: {
        servicos: ids, limite: limite ? Number(limite) : null, periodo,
        ...(dias.length < 7 ? { dias } : {}), ...(inicio ? { inicio } : {}), ...(fim ? { fim } : {}),
      },
      repasse_barbeiro: modelo === 'fixo' ? { modelo, valor: repValor ?? 0 } : { modelo, pct: Number(pct || 0) },
    });
    onSalvo();
  });
  function enviar(e: FormEvent) {
    e.preventDefault();
    const erro = !nome.trim() ? 'Informe o nome.' : !preco ? 'Informe o preço.' : !ids.length ? 'Marque ao menos um serviço.'
      : !dias.length ? 'Marque ao menos um dia.' : limite && (!Number.isInteger(Number(limite)) || Number(limite) < 1) ? 'Limite inválido.' : null;
    setFalta(erro);
    if (!erro) void salvar.executar();
  }
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-3">
      <Campo rotulo="Nome do plano" value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo tipo="dinheiro" rotulo="Preço" valor={preco} onValor={setPreco} />
      <Selecao rotulo="Cobrança" value={periodicidade} onChange={(e) => setPeriodicidade(e.target.value)}
        opcoes={[{ valor: 'mensal', rotulo: 'Todo mês' }, { valor: 'semanal', rotulo: 'Toda semana' }]} />
      <EscolhaServicos servicos={servicos} marcados={ids} onMarcar={setIds} />
      <div className="grid grid-cols-2 gap-2">
        <Numero rotulo="Limite de usos" valor={limite} onValor={setLimite} ajuda="Vazio: sem limite" />
        <Selecao rotulo="Por" value={periodo} onChange={(e) => setPeriodo(e.target.value as 'semana' | 'mes')}
          opcoes={[{ valor: 'mes', rotulo: 'Mês' }, { valor: 'semana', rotulo: 'Semana' }]} />
      </div>
      <fieldset>
        <legend className={CLASSE_ROTULO}>Dias em que vale</legend>
        <div className="grid grid-cols-2 gap-x-3">
          {DIAS.map((d, i) => (
            <Caixinha key={d} rotulo={d} checked={dias.includes(i)}
              onChange={(e) => setDias(e.target.checked ? [...dias, i].sort() : dias.filter((x) => x !== i))} />
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Numero tipo="time" rotulo="Das" valor={inicio} onValor={setInicio} />
        <Numero tipo="time" rotulo="Até" valor={fim} onValor={setFim} />
      </div>
      <Selecao rotulo="Repasse ao barbeiro" value={modelo} onChange={(e) => setModelo(e.target.value as 'fixo' | 'pote')}
        opcoes={[{ valor: 'fixo', rotulo: 'Valor fixo por atendimento' }, { valor: 'pote', rotulo: 'Pote: parte da receita do clube' }]} />
      {modelo === 'fixo'
        ? <Campo tipo="dinheiro" rotulo="Valor por atendimento" valor={repValor} onValor={setRepValor} />
        : <Numero rotulo="Percentual do pote (%)" valor={pct} onValor={setPct} />}
      <Caixinha rotulo="Ativo (aparece para vender)" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
      {(falta || salvar.erro) && <Aviso tipo="erro">{falta ?? salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar plano'}</Botao>
    </form>
  );
}

function FormPacote({ pacote, barbeariaId, servicos, onSalvo }: { pacote: Pacote | null; barbeariaId: string; servicos: Servicos; onSalvo: () => void }) {
  const [id] = useState(() => pacote?.id ?? novoIdTentativa());
  const [nome, setNome] = useState(pacote?.nome ?? '');
  const [ids, setIds] = useState<string[]>(pacote?.servicos ?? []);
  const [qtd, setQtd] = useState(pacote ? String(pacote.qtd) : '');
  const [preco, setPreco] = useState<number | null>(pacote?.preco ?? null);
  const [validade, setValidade] = useState(String(pacote?.validade_dias ?? 180));
  const [ativo, setAtivo] = useState(pacote?.ativo ?? true);
  const [falta, setFalta] = useState<string | null>(null);
  const salvar = useAcao(async () => {
    await salvarPacote({
      id, barbearia_id: barbeariaId, nome: nome.trim(), servicos: ids, qtd: Number(qtd),
      preco: paraCentavos(preco) / 100, validade_dias: Number(validade), ativo,
    });
    onSalvo();
  });
  const inteiro = (t: string) => Number.isInteger(Number(t)) && Number(t) > 0;
  function enviar(e: FormEvent) {
    e.preventDefault();
    const erro = !nome.trim() ? 'Informe o nome.' : !ids.length ? 'Marque ao menos um serviço.'
      : !inteiro(qtd) ? 'Informe quantos usos.' : !preco ? 'Informe o preço.' : !inteiro(validade) ? 'Informe a validade em dias.' : null;
    setFalta(erro);
    if (!erro) void salvar.executar();
  }
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-3">
      <Campo rotulo="Nome do pacote" value={nome} onChange={(e) => setNome(e.target.value)} />
      <EscolhaServicos servicos={servicos} marcados={ids} onMarcar={setIds} />
      <div className="grid grid-cols-2 gap-2">
        <Numero rotulo="Quantos usos" valor={qtd} onValor={setQtd} />
        <Numero rotulo="Validade (dias)" valor={validade} onValor={setValidade} />
      </div>
      <Campo tipo="dinheiro" rotulo="Preço do pacote" valor={preco} onValor={setPreco} />
      <Caixinha rotulo="Ativo (aparece para vender)" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
      {(falta || salvar.erro) && <Aviso tipo="erro">{falta ?? salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar pacote'}</Botao>
    </form>
  );
}

export default function CatalogoClube({ catalogo, barbeariaId, gestor, onMudou }: {
  catalogo: Catalogo; barbeariaId: string; gestor: boolean; onMudou: () => void;
}) {
  const servicos = useServicos(barbeariaId);
  const [plano, setPlano] = useState<Plano | 'novo' | null>(null);
  const [pacote, setPacote] = useState<Pacote | 'novo' | null>(null);
  const lista = servicos.dados ?? [];
  const pronto = () => { setPlano(null); setPacote(null); onMudou(); };
  return (
    <div className="flex flex-col gap-6">
      {!gestor && <Aviso>Só dono e gerente criam ou mudam planos e pacotes.</Aviso>}
      {servicos.erro && <Aviso tipo="erro" onTentar={servicos.recarregar}>{servicos.erro}</Aviso>}
      <Secao titulo="Planos do clube" acao={gestor && <Botao variante="texto" onClick={() => setPlano('novo')}>Novo plano</Botao>}>
        {catalogo.planos.length === 0 ? <Falta>Nenhum plano ainda.</Falta> : (
          <ul className="divide-y divide-linha border-b border-linha">
            {catalogo.planos.map((p) => (
              <li key={p.id}>
                <Linha titulo={p.nome} apoio={`${p.periodicidade === 'mensal' ? 'Mensal' : 'Semanal'}${p.ativo ? '' : ', desativado'}`}
                  valor={formatarDinheiro(p.preco)} onClick={gestor ? () => setPlano(p) : undefined} />
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Secao titulo="Pacotes" acao={gestor && <Botao variante="texto" onClick={() => setPacote('novo')}>Novo pacote</Botao>}>
        {catalogo.pacotes.length === 0 ? <Falta>Nenhum pacote ainda.</Falta> : (
          <ul className="divide-y divide-linha border-b border-linha">
            {catalogo.pacotes.map((p) => (
              <li key={p.id}>
                <Linha titulo={p.nome} apoio={`${p.qtd} usos, vale ${p.validade_dias} dias${p.ativo ? '' : ', desativado'}`}
                  valor={formatarDinheiro(p.preco)} onClick={gestor ? () => setPacote(p) : undefined} />
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Folha aberta={plano !== null} titulo={plano === 'novo' ? 'Novo plano' : 'Editar plano'} onFechar={() => setPlano(null)}>
        {plano && <FormPlano plano={plano === 'novo' ? null : plano} barbeariaId={barbeariaId} servicos={lista} onSalvo={pronto} />}
      </Folha>
      <Folha aberta={pacote !== null} titulo={pacote === 'novo' ? 'Novo pacote' : 'Editar pacote'} onFechar={() => setPacote(null)}>
        {pacote && <FormPacote pacote={pacote === 'novo' ? null : pacote} barbeariaId={barbeariaId} servicos={lista} onSalvo={pronto} />}
      </Folha>
    </div>
  );
}
