import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Selecao } from '../../componentes/kit';
import { gravarJornada } from '../../lib/dados/equipe';
import { useAcao } from '../../lib/dados/util';
import CampoData from './CampoData';
import { NOMES_DIA, ORDEM, erroDoDia, paraJornada, type Dia } from './semana';

type Props = {
  barbeariaId: string;
  unidadeId: string;
  barbeiro: { id: string; nome: string };
  outros: { id: string; nome: string }[];
  inicial: Dia[];
  nuncaSalva: boolean;
  onMudou: (mudou: boolean) => void;
};

export default function Semana({ barbeariaId, unidadeId, barbeiro, outros, inicial, nuncaSalva, onMudou }: Props) {
  const [semana, setSemana] = useState(inicial);
  // Some depois do primeiro salvamento, sem precisar buscar de novo.
  const [semCadastro, setSemCadastro] = useState(nuncaSalva);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [destino, setDestino] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);

  const invalida = semana.some((d) => erroDoDia(d) !== null);
  const nomeDestino = outros.find((b) => b.id === destino)?.nome;

  function alterar(nova: Dia[]) {
    setSemana(nova);
    setSucesso(null);
    setConfirmando(false);
    onMudou(true);
  }
  const mudar = (n: number, campos: Partial<Dia>) => alterar(semana.map((d, i) => (i === n ? { ...d, ...campos } : d)));
  const copiarDia = (n: number) => {
    alterar(semana.map((d) => (d.trabalha ? { ...semana[n] } : d)));
    setSucesso(`Horário de ${NOMES_DIA[n].toLowerCase()} copiado para os outros dias de trabalho. Falta salvar.`);
  };

  const salvar = useAcao(async () => {
    await gravarJornada(barbeariaId, unidadeId, barbeiro.id, paraJornada(semana));
    setSemCadastro(false);
    setSucesso(`Semana de ${barbeiro.nome} salva.`);
    onMudou(false);
  });
  const copiar = useAcao(async () => {
    await gravarJornada(barbeariaId, unidadeId, destino, paraJornada(semana));
    setConfirmando(false);
    setSucesso(`Semana copiada e salva para ${nomeDestino}.`);
  });
  const ocupado = salvar.executando || copiar.executando;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    setSucesso(null);
    if (!invalida) void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {semCadastro && (
        <Aviso>
          <strong>Ainda não salvo.</strong> {barbeiro.nome} não tem horário cadastrado. Deixamos segunda a sábado, das 9h às 19h: ajuste e toque em “Salvar semana”.
        </Aviso>
      )}

      <fieldset disabled={ocupado} className="min-w-0 divide-y divide-linha border-y border-linha">
        {ORDEM.map((n) => {
          const d = semana[n];
          const erro = erroDoDia(d);
          return (
            <div key={n} role="group" aria-label={NOMES_DIA[n]} className="py-2">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-placa text-corpo font-semibold">{NOMES_DIA[n]}</h3>
                <Caixinha rotulo={d.trabalha ? 'Trabalha' : 'Folga'} checked={d.trabalha} onChange={(e) => mudar(n, { trabalha: e.target.checked })} />
              </div>
              {d.trabalha && aberto !== n && !erro && (
                <div className="flex items-center justify-between gap-4">
                  <p className="min-w-0">
                    {d.inicio} às {d.fim}
                    {d.pausa && <span className="text-aco-forte">, pausa das {d.pausaInicio} às {d.pausaFim}</span>}
                  </p>
                  <Botao variante="texto" className="shrink-0" aria-label={`Mudar ${NOMES_DIA[n].toLowerCase()}`} onClick={() => setAberto(n)}>Mudar</Botao>
                </div>
              )}
              {d.trabalha && (aberto === n || erro) && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-4">
                    <CampoData type="time" rotulo="Início" value={d.inicio} onChange={(e) => mudar(n, { inicio: e.target.value })} />
                    <CampoData type="time" rotulo="Fim" value={d.fim} onChange={(e) => mudar(n, { fim: e.target.value })} />
                  </div>
                  {d.pausa && (
                    <div className="grid grid-cols-2 gap-4">
                      <CampoData type="time" rotulo="Pausa começa" value={d.pausaInicio} onChange={(e) => mudar(n, { pausaInicio: e.target.value })} />
                      <CampoData type="time" rotulo="Pausa termina" value={d.pausaFim} onChange={(e) => mudar(n, { pausaFim: e.target.value })} />
                    </div>
                  )}
                  {erro && (
                    <p role="alert" className="text-apoio text-vermelho-poste">
                      {erro}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-between gap-x-4">
                    <Botao variante="texto" onClick={() => mudar(n, { pausa: !d.pausa })}>
                      {d.pausa ? 'Tirar pausa' : 'Adicionar pausa'}
                    </Botao>
                    <Botao variante="texto" onClick={() => copiarDia(n)}>
                      Copiar para os outros dias
                    </Botao>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </fieldset>

      {sucesso && <Aviso tipo="sucesso">{sucesso}</Aviso>}
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {tentou && invalida && <Aviso tipo="erro">Corrija os dias marcados em vermelho antes de salvar.</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando} disabled={copiar.executando}>
        {salvar.executando ? 'Salvando…' : 'Salvar semana'}
      </Botao>

      {outros.length > 0 && (
        <div className="flex flex-col gap-4 border-t border-linha pt-4">
          <Selecao
            rotulo="Copiar para outro barbeiro"
            vazio="Escolha o barbeiro"
            opcoes={outros.map((b) => ({ valor: b.id, rotulo: b.nome }))}
            value={destino}
            disabled={ocupado}
            onChange={(e) => { setDestino(e.target.value); setConfirmando(false); }}
          />
          {copiar.erro && <Aviso tipo="erro">{copiar.erro}</Aviso>}
          {confirmando ? (
            <Aviso>
              <p>A semana de {nomeDestino} será trocada por esta que está na tela.</p>
              <div className="mt-4 flex flex-wrap gap-4">
                <Botao carregando={copiar.executando} onClick={() => void copiar.executar()}>
                  {copiar.executando ? 'Copiando…' : 'Trocar a semana'}
                </Botao>
                <Botao variante="texto" disabled={copiar.executando} onClick={() => setConfirmando(false)}>
                  Cancelar
                </Botao>
              </div>
            </Aviso>
          ) : (
            <Botao variante="secundario" disabled={!destino || salvar.executando} onClick={() => { setTentou(true); setSucesso(null); if (!invalida) setConfirmando(true); }}>
              Copiar esta semana
            </Botao>
          )}
        </div>
      )}
    </form>
  );
}
