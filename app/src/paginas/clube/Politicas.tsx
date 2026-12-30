import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Linha, Selecao } from '../../componentes/kit';
import { buscarClientes, useAcao, useConsulta, chamar, cliente as banco } from '../../lib/dados';
import { buscarPolitica, salvarPolitica } from '../../lib/dados/clube';
import { Carregando } from '../cliente/comum';
import { DIAS, Numero } from './comum';

type Pico = { dia: number; inicio: string; fim: string };
type Politica = Awaited<ReturnType<typeof buscarPolitica>>;

export default function Politicas({ barbeariaId, gestor }: { barbeariaId: string; gestor: boolean }) {
  const q = useConsulta(async () => ({ p: await buscarPolitica(barbeariaId) }), [barbeariaId]);
  if (q.erro) return <Aviso tipo="erro" onTentar={q.recarregar}>{q.erro}</Aviso>;
  if (!q.dados) return <Carregando texto="Lendo as regras…" />;
  return <Form key={barbeariaId} p={q.dados.p} barbeariaId={barbeariaId} gestor={gestor} />;
}

function Form({ p, barbeariaId, gestor }: { p: Politica; barbeariaId: string; gestor: boolean }) {
  const [quando, setQuando] = useState(p?.exigir_sinal_quando ?? 'nunca');
  const [tipo, setTipo] = useState(p?.sinal_valor ? 'valor' : 'pct');
  const [pct, setPct] = useState(String(p?.sinal_pct ?? 0));
  const [fixo, setFixo] = useState<number | null>(p?.sinal_valor ?? null);
  const [taxa, setTaxa] = useState<number | null>(p?.taxa_falta ?? 0);
  const [horas, setHoras] = useState(String(p?.antecedencia_cancelamento_h ?? 12));
  const [prazo, setPrazo] = useState(p?.sinal_no_prazo ?? 'devolver');
  const [picos, setPicos] = useState<Pico[]>((p?.picos as unknown as Pico[]) ?? []);
  const [isentos, setIsentos] = useState<string[]>(p?.isentos ?? []);
  const [termo, setTermo] = useState('');
  const [salvo, setSalvo] = useState(false);
  const busca = useConsulta(termo.trim().length >= 2 ? () => buscarClientes(barbeariaId, termo, 5) : null, [termo]);
  const nomes = useConsulta(
    isentos.length ? () => chamar(banco().from('clientes').select('id, nome').in('id', isentos)) : null, [isentos.join()],
  );
  const salvar = useAcao(async () => {
    await salvarPolitica({
      barbearia_id: barbeariaId, exigir_sinal_quando: quando, sinal_pct: Number(pct || 0),
      sinal_valor: tipo === 'valor' ? fixo : null, taxa_falta: taxa ?? 0,
      antecedencia_cancelamento_h: Number(horas || 0), sinal_no_prazo: prazo, picos, isentos,
    });
    setSalvo(true);
  });
  const mudarPico = (i: number, m: Partial<Pico>) => setPicos(picos.map((x, j) => (j === i ? { ...x, ...m } : x)));
  function enviar(e: FormEvent) {
    e.preventDefault();
    setSalvo(false);
    void salvar.executar();
  }
  return (
    <form noValidate onSubmit={enviar} onChange={() => setSalvo(false)} className="flex flex-col gap-4">
      {!gestor && <Aviso>Só dono e gerente mudam as regras.</Aviso>}
      <fieldset disabled={!gestor} className="flex min-w-0 flex-col gap-4">
        <Selecao rotulo="Pedir sinal" value={quando} onChange={(e) => setQuando(e.target.value)} opcoes={[
          { valor: 'nunca', rotulo: 'Nunca' }, { valor: 'sempre', rotulo: 'Sempre' }, { valor: 'novo', rotulo: 'Só de cliente novo' },
          { valor: 'lista_negra', rotulo: 'Só de quem está na lista negra' }, { valor: 'pico', rotulo: 'Só em horário de pico' },
        ]} />
        {quando !== 'nunca' && (
          <>
            <Selecao rotulo="Valor do sinal" value={tipo} onChange={(e) => setTipo(e.target.value)}
              opcoes={[{ valor: 'pct', rotulo: 'Percentual do serviço' }, { valor: 'valor', rotulo: 'Valor fixo' }]} />
            {tipo === 'pct'
              ? <Numero rotulo="Percentual (%)" valor={pct} onValor={setPct} />
              : <Campo tipo="dinheiro" rotulo="Valor fixo" valor={fixo} onValor={setFixo} />}
          </>
        )}
        {quando === 'pico' && (
          <div className="flex flex-col gap-2">
            {picos.map((x, i) => (
              <div key={i} className="border-b border-linha pb-2">
                <Selecao rotulo="Dia" value={x.dia} onChange={(e) => mudarPico(i, { dia: Number(e.target.value) })}
                  opcoes={DIAS.map((d, n) => ({ valor: String(n), rotulo: d }))} />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Numero tipo="time" rotulo="Das" valor={x.inicio} onValor={(v) => mudarPico(i, { inicio: v })} />
                  <Numero tipo="time" rotulo="Até" valor={x.fim} onValor={(v) => mudarPico(i, { fim: v })} />
                </div>
                <Botao variante="texto" onClick={() => setPicos(picos.filter((_, j) => j !== i))}>Tirar este horário</Botao>
              </div>
            ))}
            <Botao variante="secundario" onClick={() => setPicos([...picos, { dia: 6, inicio: '09:00', fim: '13:00' }])}>Pôr horário de pico</Botao>
          </div>
        )}
        <Campo tipo="dinheiro" rotulo="Taxa de falta" valor={taxa} onValor={setTaxa} ajuda="O sinal já pago conta como parte da taxa." />
        <Numero rotulo="Cancelar sem perder o sinal: até quantas horas antes" valor={horas} onValor={setHoras} />
        <Selecao rotulo="Cancelou no prazo" value={prazo} onChange={(e) => setPrazo(e.target.value)}
          opcoes={[{ valor: 'devolver', rotulo: 'Devolver o sinal' }, { valor: 'credito', rotulo: 'Virar crédito (vale)' }]} />
        <div>
          <p className="font-semibold">Clientes isentos de sinal</p>
          {isentos.length === 0 && <p className="text-aco-forte">Ninguém isento.</p>}
          <ul className="divide-y divide-linha">
            {isentos.map((id) => (
              <li key={id}>
                <Linha titulo={nomes.dados?.find((n) => n.id === id)?.nome ?? '…'}
                  valor={<Botao variante="texto" onClick={() => setIsentos(isentos.filter((x) => x !== id))}>Tirar</Botao>} />
              </li>
            ))}
          </ul>
          <Campo rotulo="Isentar um cliente" autoComplete="off" value={termo} onChange={(e) => setTermo(e.target.value)} />
          {busca.dados?.filter((c) => !isentos.includes(c.id)).map((c) => (
            <Caixinha key={c.id} rotulo={c.nome} checked={false} onChange={() => { setIsentos([...isentos, c.id]); setTermo(''); }} />
          ))}
        </div>
      </fieldset>
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {salvo && <Aviso tipo="sucesso">Regras salvas.</Aviso>}
      {gestor && <Botao type="submit" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar regras'}</Botao>}
    </form>
  );
}
