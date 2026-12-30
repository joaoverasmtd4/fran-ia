import { useMemo, useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Folha, Linha } from '../../componentes/kit';
import { criarBloqueio, excluirBloqueio, useBloqueios } from '../../lib/dados/equipe';
import { formatarHora, hojeNoFuso, inicioDoDia, limitesDoDia, localParaIso, somarDias, useAcao, ymdDoInstante } from '../../lib/dados/util';
import CampoData from './CampoData';
import { Carregando, Falha } from './comum';

const dataCurta = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;

function descrever(inicio: string, fim: string, fuso: string): string {
  const de = ymdDoInstante(inicio, fuso);
  const horaDe = formatarHora(inicio, fuso);
  const horaAte = formatarHora(fim, fuso);
  if (horaDe === '00:00' && horaAte === '00:00') {
    const ate = somarDias(ymdDoInstante(fim, fuso), -1);
    return ate === de ? `${dataCurta(de)}, dia inteiro` : `${dataCurta(de)} a ${dataCurta(ate)}`;
  }
  const ateYmd = ymdDoInstante(fim, fuso);
  return ateYmd === de ? `${dataCurta(de)}, ${horaDe} às ${horaAte}` : `${dataCurta(de)} ${horaDe} a ${dataCurta(ateYmd)} ${horaAte}`;
}

function FormBloqueio({ barbeariaId, barbeiroId, fuso, onSalvo }: {
  barbeariaId: string;
  barbeiroId: string;
  fuso: string;
  onSalvo: () => void;
}) {
  const hoje = hojeNoFuso(fuso);
  const [data, setData] = useState(hoje);
  const [ate, setAte] = useState('');
  const [inteiro, setInteiro] = useState(true);
  const [de, setDe] = useState('');
  const [fim, setFim] = useState('');
  const [motivo, setMotivo] = useState('');
  const [tentou, setTentou] = useState(false);

  let erro: string | null = null;
  if (!data) erro = 'Escolha o dia.';
  else if (inteiro && ate && ate < data) erro = 'O último dia não pode ser antes do primeiro.';
  else if (!inteiro && (!de || !fim)) erro = 'Preencha o começo e o fim.';
  else if (!inteiro && fim <= de) erro = 'O fim precisa ser depois do início.';

  const salvar = useAcao(async () => {
    const periodo = inteiro
      ? { inicio: limitesDoDia(data, fuso).inicio, fim: limitesDoDia(ate || data, fuso).fim }
      : { inicio: localParaIso(data, de, fuso), fim: localParaIso(data, fim, fuso) };
    await criarBloqueio(barbeariaId, { barbeiro_id: barbeiroId, motivo: motivo.trim() || null, ...periodo });
    onSalvo();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!erro) void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Caixinha rotulo="Dia inteiro" checked={inteiro} onChange={(e) => setInteiro(e.target.checked)} />
      {inteiro ? (
        <div className="grid grid-cols-2 gap-4">
          <CampoData type="date" rotulo="Dia" min={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          <CampoData type="date" rotulo="Até (opcional)" min={data} value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
      ) : (
        <>
          <CampoData type="date" rotulo="Dia" min={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <CampoData type="time" rotulo="Das" value={de} onChange={(e) => setDe(e.target.value)} />
            <CampoData type="time" rotulo="Até as" value={fim} onChange={(e) => setFim(e.target.value)} />
          </div>
        </>
      )}
      <Campo rotulo="Motivo (opcional)" placeholder="Férias, médico…" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      {tentou && erro && <Aviso tipo="erro">{erro}</Aviso>}
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>
        {salvar.executando ? 'Salvando…' : 'Bloquear'}
      </Botao>
    </form>
  );
}

export default function Bloqueios({ barbeariaId, barbeiroId, fuso }: { barbeariaId: string; barbeiroId: string; fuso: string }) {
  const janela = useMemo(() => {
    const hoje = hojeNoFuso(fuso);
    return { inicio: inicioDoDia(hoje, fuso), fim: inicioDoDia(somarDias(hoje, 730), fuso) };
  }, [fuso]);
  const bloqueios = useBloqueios(barbeariaId, janela.inicio, janela.fim);
  const [aberta, setAberta] = useState(false);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const excluir = useAcao(async (id: string) => {
    await excluirBloqueio(id);
    setConfirmar(null);
    bloqueios.recarregar();
  });
  const lista = bloqueios.dados?.filter((b) => b.barbeiro_id === barbeiroId);

  return (
    <section aria-labelledby="titulo-bloqueios" className="flex flex-col gap-4 border-t border-linha pt-4">
      <h2 id="titulo-bloqueios" className="font-placa text-titulo font-semibold">
        Folgas e bloqueios
      </h2>
      {bloqueios.erro && <Falha erro={bloqueios.erro} onTentar={bloqueios.recarregar} />}
      {!lista ? (
        !bloqueios.erro && <Carregando texto="Carregando as folgas…" />
      ) : lista.length === 0 ? (
        <p className="text-aco-forte">Nenhuma folga ou bloqueio marcado daqui para a frente.</p>
      ) : (
        <ul className="divide-y divide-linha border-y border-linha">
          {lista.map((b) => (
            <li key={b.id}>
              <Linha
                titulo={descrever(b.inicio, b.fim, fuso)}
                apoio={b.motivo}
                valor={
                  confirmar !== b.id && (
                    <Botao variante="texto" onClick={() => { excluir.limparErro(); setConfirmar(b.id); }}>
                      Excluir
                    </Botao>
                  )
                }
              />
              {confirmar === b.id && (
                <div className="flex flex-wrap items-center gap-4 pb-4">
                  <Botao variante="perigo" carregando={excluir.executando} onClick={() => void excluir.executar(b.id)}>
                    {excluir.executando ? 'Excluindo…' : 'Confirmar exclusão'}
                  </Botao>
                  <Botao variante="texto" disabled={excluir.executando} onClick={() => setConfirmar(null)}>
                    Cancelar
                  </Botao>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {excluir.erro && <Aviso tipo="erro">{excluir.erro}</Aviso>}
      <Botao variante="secundario" onClick={() => setAberta(true)}>
        Nova folga ou bloqueio
      </Botao>
      <Folha aberta={aberta} titulo="Folga ou bloqueio" onFechar={() => setAberta(false)}>
        <FormBloqueio barbeariaId={barbeariaId} barbeiroId={barbeiroId} fuso={fuso} onSalvo={() => { setAberta(false); bloqueios.recarregar(); }} />
      </Folha>
    </section>
  );
}
