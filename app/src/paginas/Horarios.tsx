import { useState } from 'react';
import { Aviso, Botao, Selecao, Vazio } from '../componentes/kit';
import { useBarbeiros, useJornada } from '../lib/dados/equipe';
import { useUnidadeAtual } from '../lib/unidade';
import Bloqueios from './cadastros/Bloqueios';
import { Carregando, Falha, SemAcesso } from './cadastros/comum';
import Semana from './cadastros/Semana';
import { montarSemana } from './cadastros/semana';

export default function Horarios() {
  const { ehGestor, barbeariaId, unidadeId, fuso, carregando, erro } = useUnidadeAtual();
  if (!ehGestor || !barbeariaId) return <SemAcesso />;
  if (erro) return <Aviso tipo="erro">{erro}</Aviso>;
  if (!unidadeId) {
    return carregando ? <Carregando texto="Carregando a barbearia…" /> : <Vazio titulo="Sem unidade" texto="Esta barbearia ainda não tem uma unidade cadastrada." />;
  }
  return <Tela key={unidadeId} barbeariaId={barbeariaId} unidadeId={unidadeId} fuso={fuso} />;
}

function Tela({ barbeariaId, unidadeId, fuso }: { barbeariaId: string; unidadeId: string; fuso: string }) {
  const barbeiros = useBarbeiros(barbeariaId, false);
  const [escolhido, setEscolhido] = useState('');
  const [mudou, setMudou] = useState(false);
  const [trocarPara, setTrocarPara] = useState<string | null>(null);

  if (!barbeiros.dados) {
    return barbeiros.erro ? <Falha erro={barbeiros.erro} onTentar={barbeiros.recarregar} /> : <Carregando texto="Carregando a equipe…" />;
  }
  const lista = barbeiros.dados;
  if (lista.length === 0) {
    return <Vazio titulo="Nenhum barbeiro ativo" texto="Cadastre o barbeiro antes de marcar os horários." acao={<Botao para="/mais/equipe">Cadastrar barbeiro</Botao>} />;
  }
  const barbeiro = lista.find((b) => b.id === escolhido) ?? lista[0];

  function trocar(id: string) {
    setEscolhido(id);
    setMudou(false);
    setTrocarPara(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <Selecao
        rotulo="Barbeiro"
        opcoes={lista.map((b) => ({ valor: b.id, rotulo: b.nome }))}
        value={barbeiro.id}
        onChange={(e) => (mudou ? setTrocarPara(e.target.value) : trocar(e.target.value))}
      />
      {trocarPara && (
        <Aviso>
          <p>A semana de {barbeiro.nome} tem mudanças não salvas.</p>
          <div className="mt-4 flex flex-wrap gap-4">
            <Botao variante="secundario" onClick={() => setTrocarPara(null)}>
              Continuar editando
            </Botao>
            <Botao variante="texto" onClick={() => trocar(trocarPara)}>
              Descartar e trocar
            </Botao>
          </div>
        </Aviso>
      )}
      <Jornada
        key={barbeiro.id}
        barbeariaId={barbeariaId}
        unidadeId={unidadeId}
        barbeiro={barbeiro}
        outros={lista.filter((b) => b.id !== barbeiro.id)}
        onMudou={setMudou}
      />
      <Bloqueios key={`b-${barbeiro.id}`} barbeariaId={barbeariaId} barbeiroId={barbeiro.id} fuso={fuso} />
    </div>
  );
}

function Jornada({ barbeariaId, unidadeId, barbeiro, outros, onMudou }: {
  barbeariaId: string;
  unidadeId: string;
  barbeiro: { id: string; nome: string };
  outros: { id: string; nome: string }[];
  onMudou: (mudou: boolean) => void;
}) {
  const jornada = useJornada(unidadeId, barbeiro.id);
  if (!jornada.dados) {
    return jornada.erro ? <Falha erro={jornada.erro} onTentar={jornada.recarregar} /> : <Carregando texto="Carregando a semana…" />;
  }
  return (
    <Semana
      barbeariaId={barbeariaId}
      unidadeId={unidadeId}
      barbeiro={barbeiro}
      outros={outros}
      inicial={montarSemana(jornada.dados)}
      nuncaSalva={jornada.dados.length === 0}
      onMudou={onMudou}
    />
  );
}
