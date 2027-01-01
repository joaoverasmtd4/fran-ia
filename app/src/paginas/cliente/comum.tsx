import { useId } from 'react';
import { Campo, ListraPoste, Selecao, mascararTelefone } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { FUSO_PADRAO, useBarbeiros } from '../../lib/dados';

export type Formulario = { nome: string; telefone: string; nascimento: string; barbeiro: string; grupos: string };

export const FORMULARIO_VAZIO: Formulario = { nome: '', telefone: '', nascimento: '', barbeiro: '', grupos: '' };

export const listaDeGrupos = (texto: string) => [...new Set(texto.split(',').map((g) => g.trim()).filter(Boolean))].slice(0, 10);

export function formatarTelefone(telefone: string): string {
  return mascararTelefone(telefone);
}

export function formatarData(instante: string, fuso: string = FUSO_PADRAO): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(instante));
}

// O banco só permite um cliente por telefone; a mensagem dele vem em inglês.
export function traduzirErro(erro: string): string {
  return erro.includes('duplicate key') && erro.includes('telefone')
    ? 'Já existe um cliente com esse telefone. Procure por ele na lista.'
    : erro;
}

export function Carregando({ texto }: { texto: string }) {
  return (
    <div>
      <p role="status" className="mb-2 text-aco-forte">
        {texto}
      </p>
      <ListraPoste andando rotulo={texto} />
    </div>
  );
}

export function CamposCliente({
  barbeariaId,
  valor,
  onValor,
  erroNome,
}: {
  barbeariaId: string;
  valor: Formulario;
  onValor: (novo: Formulario) => void;
  erroNome?: string | null;
}) {
  const barbeiros = useBarbeiros(barbeariaId, false);
  const idData = useId();
  const opcoes = (barbeiros.dados ?? []).map((b) => ({ valor: b.id, rotulo: b.nome }));
  // Preferido que está inativo continua escolhido até alguém trocar.
  if (valor.barbeiro && !opcoes.some((o) => o.valor === valor.barbeiro)) {
    opcoes.push({ valor: valor.barbeiro, rotulo: barbeiros.carregando ? 'Carregando…' : 'Barbeiro inativo' });
  }
  return (
    <>
      <Campo rotulo="Nome" value={valor.nome} erro={erroNome} autoComplete="off" onChange={(e) => onValor({ ...valor, nome: e.target.value })} />
      <Campo tipo="telefone" rotulo="Telefone" autoComplete="off" valor={valor.telefone} onValor={(telefone) => onValor({ ...valor, telefone })} />
      <div>
        <label htmlFor={idData} className={CLASSE_ROTULO}>
          Nascimento
        </label>
        <input
          id={idData}
          type="date"
          value={valor.nascimento}
          onChange={(e) => onValor({ ...valor, nascimento: e.target.value })}
          className={`mt-1 block ${classeControle(false)}`}
        />
      </div>
      <Selecao
        rotulo="Barbeiro preferido"
        vazio="Sem preferência"
        opcoes={opcoes}
        value={valor.barbeiro}
        erro={barbeiros.erro}
        onChange={(e) => onValor({ ...valor, barbeiro: e.target.value })}
      />
      <Campo rotulo="Grupos (opcional)" ajuda="Separe com vírgula. Ex.: Estudante, Convênio, 60+. Serve para promoção de um grupo só." autoComplete="off"
        value={valor.grupos} onChange={(e) => onValor({ ...valor, grupos: e.target.value })} />
    </>
  );
}
