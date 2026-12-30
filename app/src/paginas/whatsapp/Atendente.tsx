import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Selecao } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { useAcao, useConsulta } from '../../lib/dados';
import { buscarAtendente, gravarAtendente, type Atendente as Dados } from '../../lib/dados/whatsapp';
import { Carregando } from '../cliente/comum';

const TONS = [
  { valor: 'descontraido', rotulo: 'Descontraído' },
  { valor: 'profissional', rotulo: 'Profissional' },
  { valor: 'direto', rotulo: 'Curto e direto' },
  { valor: 'livre', rotulo: 'Escrever do meu jeito' },
];

export default function Atendente({ barbeariaId }: { barbeariaId: string }) {
  const atual = useConsulta(() => buscarAtendente(barbeariaId), [barbeariaId]);
  return (
    <section aria-label="Atendente" className="flex flex-col gap-4">
      <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">Atendente</h2>
      {atual.erro && <Aviso tipo="erro" onTentar={atual.recarregar}>{atual.erro}</Aviso>}
      {atual.dados ? <Formulario barbeariaId={barbeariaId} inicial={atual.dados} /> : !atual.erro && <Carregando texto="Lendo a atendente…" />}
    </section>
  );
}

function Formulario({ barbeariaId, inicial }: { barbeariaId: string; inicial: Dados }) {
  const pronto = TONS.some((t) => t.valor !== 'livre' && t.valor === inicial.tom);
  const [nome, setNome] = useState(inicial.nome_atendente);
  const [tom, setTom] = useState(pronto ? inicial.tom : 'livre');
  const [livre, setLivre] = useState(pronto ? '' : inicial.tom);
  const [inicio, setInicio] = useState(inicial.silencio_inicio.slice(0, 5));
  const [fim, setFim] = useState(inicial.silencio_fim.slice(0, 5));
  const [gravado, setGravado] = useState(false);
  const [tentou, setTentou] = useState(false);
  const salvar = useAcao(gravarAtendente);

  const erroNome = !nome.trim() ? 'Dê um nome à atendente' : undefined;
  const erroTom = tom === 'livre' && !livre.trim() ? 'Descreva o jeito de falar' : undefined;
  const erroHora = !inicio || !fim ? 'Informe o começo e o fim' : null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    setGravado(false);
    if (erroNome || erroTom || erroHora) return;
    await salvar.executar(barbeariaId, {
      nome_atendente: nome.trim(),
      tom: tom === 'livre' ? livre.trim() : tom,
      silencio_inicio: inicio,
      silencio_fim: fim,
    });
    setGravado(true);
  }

  const hora = (rotulo: string, valor: string, mudar: (v: string) => void) => (
    <label className="min-w-0">
      <span className={CLASSE_ROTULO}>{rotulo}</span>
      <input type="time" value={valor} onChange={(e) => mudar(e.target.value)} className={`mt-1 block ${classeControle(false)}`} />
    </label>
  );

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Campo rotulo="Nome da atendente" maxLength={30} value={nome} onChange={(e) => setNome(e.target.value)} erro={tentou ? erroNome : undefined} />
      <Selecao rotulo="Tom de voz" opcoes={TONS} value={tom} onChange={(e) => setTom(e.target.value)} />
      {tom === 'livre' && (
        <Campo rotulo="Como ela deve falar" maxLength={200} value={livre} onChange={(e) => setLivre(e.target.value)} erro={tentou ? erroTom : undefined} />
      )}
      <fieldset>
        <legend className="font-semibold">Horário de silêncio</legend>
        <p className="text-apoio text-aco-forte">Nada sai da fila nesse período. Começo e fim iguais: sem silêncio.</p>
        <div className="mt-2 grid grid-cols-2 gap-4">
          {hora('Começa', inicio, setInicio)}
          {hora('Termina', fim, setFim)}
        </div>
        {tentou && erroHora && <Aviso tipo="erro">{erroHora}</Aviso>}
      </fieldset>
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {gravado && !salvar.erro && <Aviso tipo="sucesso">Atendente gravada.</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar atendente'}</Botao>
    </form>
  );
}
