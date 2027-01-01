import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Folha, ListraPoste, TiraDias, Vazio, formatarDinheiro } from '../../componentes/kit';
import {
  ErroPublico, gravarSessao, lerSessao, pedirPublico, type MeuHorario, type MeusHorarios, type Sessao,
} from '../../lib/dados/publico';
import { formatarHora, hojeNoFuso, useAcao, useConsulta, ymdDoInstante } from '../../lib/dados/util';
import Codigo, { pedirCodigo } from './Codigo';
import { arquivoIcs, baixar, quando } from './util';

const dataLocal = (ymd: string) => {
  const [a, m, d] = ymd.split('-').map(Number);
  return new Date(a, m - 1, d);
};

type Props = { slug: string; onOcupado: (o: boolean) => void; onMarcar: () => void };

export default function Meus({ slug, onOcupado, onMarcar }: Props) {
  const [sessao, setSessao] = useState<Sessao | null>(() => lerSessao(slug));
  const [telefone, setTelefone] = useState('');
  const [codigoPara, setCodigoPara] = useState('');
  const [erroTel, setErroTel] = useState('');
  const pedir = useAcao(async () => {
    await pedirCodigo(slug, telefone);
    setCodigoPara(telefone);
  });

  function sair() {
    gravarSessao(slug, null);
    setSessao(null);
    setCodigoPara('');
  }

  if (sessao) return <Lista slug={slug} sessao={sessao} onSair={sair} onOcupado={onOcupado} onMarcar={onMarcar} />;
  if (codigoPara) {
    return <Codigo slug={slug} telefone={codigoPara} onConfirmado={setSessao} onTrocar={() => setCodigoPara('')} />;
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const d = telefone.replace(/\D/g, '');
    const ruim = d.length < 10 || d.length > 13;
    setErroTel(ruim ? 'Informe o celular com DDD.' : '');
    if (!ruim) void pedir.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <h1 className="font-placa text-titulo font-semibold">Meus horários</h1>
      <p>Informe o celular que você usou para marcar. Mandamos um código pelo WhatsApp.</p>
      <Campo tipo="telefone" rotulo="Celular com DDD" valor={telefone} onValor={setTelefone} autoComplete="tel" erro={erroTel} />
      {pedir.erro && <Aviso tipo="erro">{pedir.erro}</Aviso>}
      <Botao largo type="submit" carregando={pedir.executando}>{pedir.executando ? 'Enviando…' : 'Receber o código'}</Botao>
      <Botao variante="texto" onClick={onMarcar}>Marcar um horário</Botao>
    </form>
  );
}

function Lista({ slug, sessao, onSair, onOcupado, onMarcar }: Props & { sessao: Sessao; onSair: () => void }) {
  const [trocados, setTrocados] = useState<MeusHorarios | null>(null);
  const [remarcar, setRemarcar] = useState<MeuHorario | null>(null);
  const [cancelar, setCancelar] = useState<MeuHorario | null>(null);
  const [recado, setRecado] = useState('');

  // sessão vencida no servidor: volta a pedir o código
  async function pedir<T>(corpo: Record<string, unknown>): Promise<T> {
    try {
      return await pedirPublico<T>({ slug, sessao: sessao.token, ...corpo });
    } catch (e) {
      if (e instanceof ErroPublico && e.status === 401) onSair();
      throw e;
    }
  }
  const consulta = useConsulta<MeusHorarios>(() => pedir({ acao: 'meus' }), [sessao.token]);
  const dados = trocados ?? consulta.dados;

  const fazerCancelar = useAcao(async (h: MeuHorario) => {
    onOcupado(true);
    try {
      setTrocados(await pedir({ acao: 'meu_cancelar', agendamento: h.id }));
      setCancelar(null);
      setRecado('Horário cancelado.');
    } finally {
      onOcupado(false);
    }
  });

  if (!dados) {
    return consulta.erro
      ? <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>
      : <><ListraPoste andando rotulo="Carregando" /><p className="text-aco-forte">Carregando…</p></>;
  }
  const { barbearia: casa, horarios } = dados;

  return (
    <>
      <h1 className="font-placa text-titulo font-semibold">Meus horários</h1>
      {recado && <Aviso tipo="sucesso">{recado}</Aviso>}
      {horarios.length === 0 ? (
        <Vazio titulo="Nenhum horário marcado" texto="Quando você marcar, aparece aqui." />
      ) : (
        <ul className="divide-y divide-linha border-y border-linha">
          {horarios.map((h, i) => (
            <li key={h.id} className="space-y-2 py-4">
              <p className="font-placa text-titulo font-semibold first-letter:uppercase">{quando(h.inicio, casa.fuso)}</p>
              <p className="break-words">
                {h.servicos.join(' + ')} com {h.barbeiro}, {formatarDinheiro(Number(h.promo?.total ?? h.valor))}
                {h.endereco && <span className="block text-apoio text-aco-forte">{h.endereco}</span>}
              </p>
              <Botao largo variante={i === 0 ? 'principal' : 'secundario'} onClick={() =>
                baixar('horario.ics', arquivoIcs(casa, h, `${window.location.origin}/b/${slug}#meus`), 'text/calendar;charset=utf-8')}>
                Salvar no calendário
              </Botao>
              {h.pode_mudar ? (
                <div className="grid grid-cols-2 gap-2">
                  <Botao variante="secundario" onClick={() => { setRecado(''); setRemarcar(h); }}>Remarcar</Botao>
                  <Botao variante="texto" onClick={() => { setRecado(''); setCancelar(h); }}>Cancelar horário</Botao>
                </div>
              ) : (
                <p className="text-apoio text-aco-forte">Está em cima da hora para mudar por aqui. Fale com a barbearia.</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Botao largo variante={horarios.length ? 'secundario' : 'principal'} onClick={onMarcar}>Marcar outro horário</Botao>
      <Botao variante="texto" onClick={onSair}>Sair deste telefone</Botao>

      <Folha aberta={remarcar !== null} titulo="Remarcar" onFechar={() => setRemarcar(null)}>
        {remarcar && (
          <Remarcar horario={remarcar} fuso={casa.fuso} diasMax={dados.dias_max} pedir={pedir} onOcupado={onOcupado}
            onFeito={(d) => { setTrocados(d); setRemarcar(null); setRecado('Horário remarcado.'); }} />
        )}
      </Folha>
      <Folha aberta={cancelar !== null} titulo="Cancelar o horário?" onFechar={() => !fazerCancelar.executando && setCancelar(null)}>
        {cancelar && (
          <div className="space-y-4">
            <p className="first-letter:uppercase">{quando(cancelar.inicio, casa.fuso)}</p>
            {fazerCancelar.erro && <Aviso tipo="erro">{fazerCancelar.erro}</Aviso>}
            <Botao variante="perigo" largo carregando={fazerCancelar.executando} onClick={() => void fazerCancelar.executar(cancelar)}>
              {fazerCancelar.executando ? 'Cancelando…' : 'Sim, cancelar'}
            </Botao>
            <Botao variante="secundario" largo onClick={() => setCancelar(null)}>Manter o horário</Botao>
          </div>
        )}
      </Folha>
    </>
  );
}

function Remarcar({ horario, fuso, diasMax, pedir, onOcupado, onFeito }: {
  horario: MeuHorario; fuso: string; diasMax: number; onOcupado: (o: boolean) => void;
  pedir: <T>(corpo: Record<string, unknown>) => Promise<T>; onFeito: (d: MeusHorarios) => void;
}) {
  const hoje = dataLocal(hojeNoFuso(fuso));
  const [dia, setDia] = useState(() => dataLocal(ymdDoInstante(horario.inicio, fuso)));
  const [novo, setNovo] = useState('');
  const ymd = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
  const livres = useConsulta<{ horarios: string[] }>(
    () => pedir({ acao: 'meu_livres', agendamento: horario.id, dia: ymd }), [horario.id, ymd]);
  const trocar = useAcao(async () => {
    onOcupado(true);
    try {
      onFeito(await pedir({ acao: 'meu_remarcar', agendamento: horario.id, inicio: novo }));
    } catch (e) {
      livres.recarregar();
      throw e;
    } finally {
      onOcupado(false);
    }
  });

  return (
    <div className="space-y-4">
      <p className="text-aco-forte">Com {horario.barbeiro}. Hoje está em {quando(horario.inicio, fuso)}.</p>
      <TiraDias selecionado={dia} inicio={hoje} hoje={hoje} quantidade={diasMax + 1}
        onSelecionar={(d) => { setDia(d); setNovo(''); }} />
      {livres.carregando && <><ListraPoste andando rotulo="Procurando horários" /><p className="text-aco-forte">Procurando horários…</p></>}
      {livres.erro && <Aviso tipo="erro" onTentar={livres.recarregar}>{livres.erro}</Aviso>}
      {!livres.carregando && livres.dados && (livres.dados.horarios.length ? (
        <ul className="grid grid-cols-4 gap-2">
          {livres.dados.horarios.map((h) => (
            <li key={h}>
              <button type="button" onClick={() => setNovo(h)} aria-pressed={h === novo}
                className={`min-h-12 w-full rounded border font-placa text-titulo font-semibold ${
                  h === novo ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}>
                {formatarHora(h, fuso)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nenhum horário livre neste dia. Escolha outro.</p>
      ))}
      {trocar.erro && <Aviso tipo="erro">{trocar.erro}</Aviso>}
      <div className="sticky bottom-0 bg-branco py-2">
        <Botao largo disabled={!novo} carregando={trocar.executando} onClick={() => void trocar.executar()}>
          {trocar.executando ? 'Remarcando…' : novo ? `Mudar para ${formatarHora(novo, fuso)}` : 'Escolha o novo horário'}
        </Botao>
      </div>
    </div>
  );
}
