import { Fragment, useState } from 'react';
import { Aviso, BarraInferior, Botao, Etiqueta, TiraDias, Topo, type StatusAgendamento } from '../../componentes/kit';

const BARBEIROS = [
  { id: 'rafa', nome: 'Rafael', cor: '#C9861A' },
  { id: 'diego', nome: 'Diego', cor: '#14808C' },
  { id: 'bruno', nome: 'Bruno', cor: '#7A4FB0' },
];

type Horario = {
  hora: string;
  barbeiro: string;
  cliente?: string;
  servico: string;
  status?: StatusAgendamento;
};

// Sem "cliente" = horário vago para encaixe.
const HORARIOS: Horario[] = [
  { hora: '09:00', barbeiro: 'rafa', cliente: 'João Pedro Alves', servico: 'Corte', status: 'concluido' },
  { hora: '09:30', barbeiro: 'diego', cliente: 'Carlos Menezes', servico: 'Barba', status: 'concluido' },
  { hora: '10:00', barbeiro: 'bruno', cliente: 'Felipe Souza', servico: 'Corte e barba', status: 'faltou' },
  { hora: '11:00', barbeiro: 'rafa', cliente: 'André Lima', servico: 'Corte degradê', status: 'concluido' },
  { hora: '13:30', barbeiro: 'diego', cliente: 'Gustavo Rocha', servico: 'Corte', status: 'cancelado' },
  { hora: '14:00', barbeiro: 'rafa', cliente: 'Marcos Vinícius', servico: 'Corte degradê e barba', status: 'em_atendimento' },
  { hora: '14:30', barbeiro: 'diego', servico: '30 min livres' },
  { hora: '15:00', barbeiro: 'bruno', cliente: 'Lucas Ferreira', servico: 'Corte', status: 'confirmado' },
  { hora: '15:00', barbeiro: 'diego', cliente: 'Renato Campos', servico: 'Barba com toalha quente', status: 'confirmado' },
  { hora: '16:00', barbeiro: 'rafa', cliente: 'Thiago Nunes', servico: 'Corte', status: 'agendado' },
  { hora: '18:00', barbeiro: 'bruno', cliente: 'Eduardo Prado', servico: 'Corte e sobrancelha', status: 'agendado' },
];

const HORAS = Array.from({ length: 11 }, (_, i) => i + 9);
const AGORA = '14:12';
const ENCERRADOS: StatusAgendamento[] = ['concluido', 'cancelado', 'faltou'];
const HOJE = new Date(2026, 11, 29);

function LinhaAgora() {
  return (
    <div className="flex items-center gap-2 py-1" aria-label={`Agora são ${AGORA}`}>
      <span className="rounded-sm bg-tinta px-1.5 font-placa text-corpo font-semibold text-porcelana">{AGORA}</span>
      <span className="h-0.5 flex-1 bg-tinta" />
    </div>
  );
}

export default function AgendaModelo() {
  const [dia, setDia] = useState(HOJE);
  const [filtro, setFiltro] = useState('todos');
  const [aviso, setAviso] = useState<string | null>(null);
  const ehHoje = dia.toDateString() === HOJE.toDateString();
  const visiveis = ehHoje ? HORARIOS.filter((h) => filtro === 'todos' || h.barbeiro === filtro) : [];

  return (
    <div className="flex flex-1 shrink-0 flex-col">
      <Topo nome="Barbearia do Zé" tela="Agenda" fixo={false} />

      <div className="border-b border-linha bg-branco px-2 py-1">
        <TiraDias selecionado={dia} onSelecionar={setDia} hoje={HOJE} />
      </div>

      <div role="group" aria-label="Barbeiro" className="sem-barra flex shrink-0 gap-1.5 overflow-x-auto px-3 py-3">
        {[{ id: 'todos', nome: 'Todos', cor: '' }, ...BARBEIROS].map((b) => (
          <button
            key={b.id}
            type="button"
            aria-pressed={filtro === b.id}
            onClick={() => setFiltro(b.id)}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 font-medium ${
              filtro === b.id ? 'border-placa bg-placa text-sobre-placa' : 'border-aco bg-branco'
            }`}
          >
            {b.cor && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: b.cor }} />}
            {b.nome}
          </button>
        ))}
      </div>

      {!ehHoje ? (
        <div className="px-4 py-8">
          <p className="text-aco-forte">Nenhum horário neste dia.</p>
          <Botao variante="texto" onClick={() => setAviso('Na agenda real, abre o novo horário.')}>
            Agendar o primeiro
          </Botao>
        </div>
      ) : (
        <ol className="px-4 pb-2">
          {HORAS.map((hora) => {
            const daHora = visiveis.filter((h) => Number(h.hora.slice(0, 2)) === hora);
            const agoraAqui = hora === Number(AGORA.slice(0, 2));
            const antes = daHora.filter((h) => h.hora <= AGORA).length;
            return (
              <li key={hora} className="grid min-h-[40px] grid-cols-[3.25rem_minmax(0,1fr)] border-t border-linha">
                <span className="pt-2 font-placa text-hora font-semibold">{hora}h</span>
                <div className="flex flex-col py-1">
                  {daHora.map((h, i) => {
                    const b = BARBEIROS.find((x) => x.id === h.barbeiro)!;
                    const minutos = h.hora.slice(3);
                    const apagado = h.status === 'cancelado' || h.status === 'faltou';
                    return (
                      <Fragment key={h.hora + h.barbeiro}>
                        {agoraAqui && i === antes && <LinhaAgora />}
                        {h.cliente && h.status && ENCERRADOS.includes(h.status) ? (
                          // O que já passou ocupa uma linha só: sobra tela para o que vem.
                          <div className="my-0.5 flex min-h-[44px] items-center gap-2 border-l-[6px] bg-branco py-1 pl-3 pr-2" style={{ borderColor: b.cor }}>
                            <span className="font-placa text-preco text-aco-forte">{`${hora}:${minutos}`}</span>
                            <span className={`min-w-0 flex-1 truncate text-aco-forte ${apagado ? 'line-through' : 'font-medium'}`}>
                              {h.cliente}
                              <span className="sr-only">
                                , {h.servico}, com {b.nome}
                              </span>
                            </span>
                            <Etiqueta status={h.status} />
                          </div>
                        ) : h.cliente ? (
                          <div className="my-0.5 border-l-[6px] bg-branco py-2 pl-3 pr-2" style={{ borderColor: b.cor }}>
                            <p className="break-words font-semibold">
                              <span className="mr-2 font-placa text-preco">{`${hora}:${minutos}`}</span>
                              {h.cliente}
                            </p>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="min-w-0 text-apoio text-aco-forte">
                                {h.servico}, com {b.nome}
                              </p>
                              {h.status && <Etiqueta status={h.status} />}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAviso(`Encaixe às ${h.hora} com ${b.nome}.`)}
                            className="my-0.5 flex min-h-[56px] items-center justify-between gap-2 rounded border-2 border-dashed border-azul-poste py-2 pl-3 pr-3 text-left"
                          >
                            <span className="min-w-0">
                              <span className="block font-semibold">
                                <span className="mr-2 font-placa text-preco">{h.hora}</span>
                                Vago
                              </span>
                              <span className="block text-apoio text-aco-forte">
                                {h.servico} com {b.nome}
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold text-azul-poste">Encaixar</span>
                          </button>
                        )}
                      </Fragment>
                    );
                  })}
                  {agoraAqui && antes === daHora.length && <LinhaAgora />}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="barra-modelo sticky bottom-0 z-10 mt-auto">
        <div className="border-t border-linha bg-porcelana px-4 py-2">
          {aviso && (
            <div className="mb-2">
              <Aviso>{aviso}</Aviso>
            </div>
          )}
          <Botao largo onClick={() => setAviso('Na agenda real, abre o novo horário.')}>
            Agendar
          </Botao>
        </div>
        <BarraInferior demonstracao="Agenda" />
      </div>
    </div>
  );
}
