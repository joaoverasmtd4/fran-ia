export type StatusAgendamento = 'agendado' | 'confirmado' | 'em_atendimento' | 'concluido' | 'cancelado' | 'faltou';
export type StatusComanda = 'aberta' | 'fechada' | 'cancelada';
export type Status = StatusAgendamento | StatusComanda;

// Os nomes são os mesmos gravados no banco.
const ESTILOS: Record<Status, { rotulo: string; classe: string }> = {
  agendado: { rotulo: 'Agendado', classe: 'border-aco text-aco-forte' },
  confirmado: { rotulo: 'Confirmado', classe: 'border-azul-poste text-azul-poste' },
  em_atendimento: { rotulo: 'Em atendimento', classe: 'border-azul-poste bg-azul-poste text-sobre-acao' },
  concluido: { rotulo: 'Concluído', classe: 'border-verde-caixa text-verde-caixa' },
  cancelado: { rotulo: 'Cancelado', classe: 'border-vermelho-poste text-vermelho-poste' },
  faltou: { rotulo: 'Faltou', classe: 'border-vermelho-poste bg-vermelho-poste text-sobre-acao' },
  aberta: { rotulo: 'Aberta', classe: 'border-azul-poste text-azul-poste' },
  fechada: { rotulo: 'Fechada', classe: 'border-verde-caixa text-verde-caixa' },
  cancelada: { rotulo: 'Cancelada', classe: 'border-vermelho-poste text-vermelho-poste' },
};

export default function Etiqueta({ status }: { status: Status }) {
  const { rotulo, classe } = ESTILOS[status];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-sm border px-1.5 text-apoio font-medium leading-5 ${classe}`}>
      {rotulo}
    </span>
  );
}
