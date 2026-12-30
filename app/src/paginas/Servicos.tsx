import { useState } from 'react';
import { Botao, Dinheiro, Folha, Linha, ListraPoste } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { useServicos } from '../lib/dados/servicos';
import { Carregando, Falha, SemAcesso } from './cadastros/comum';
import Excecoes from './cadastros/Excecoes';
import FormServico, { type Servico } from './cadastros/FormServico';
import ServicosComuns from './cadastros/ServicosComuns';

export default function Servicos() {
  const { atual, ehGestor } = useBarbearia();
  if (!ehGestor || !atual) return <SemAcesso />;
  return <Tela key={atual.barbearia_id} barbeariaId={atual.barbearia_id} />;
}

function Tela({ barbeariaId }: { barbeariaId: string }) {
  const servicos = useServicos(barbeariaId);
  // null: fechada; 'novo'; ou o serviço em edição.
  const [folha, setFolha] = useState<Servico | 'novo' | null>(null);
  const [criandoComuns, setCriandoComuns] = useState(false);
  const lista = servicos.dados;

  if (!lista) {
    return servicos.erro ? <Falha erro={servicos.erro} onTentar={servicos.recarregar} /> : <Carregando texto="Carregando os serviços…" />;
  }

  const ativos = lista.filter((s) => s.ativo);
  const inativos = lista.filter((s) => !s.ativo);
  const emEdicao = folha === 'novo' ? null : folha;

  function tabela(itens: Servico[]) {
    return (
      <ul className="divide-y divide-linha border-y border-linha">
        {itens.map((s) => (
          <li key={s.id}>
            <Linha titulo={s.nome} apoio={`${s.duracao_min} min`} valor={<Dinheiro valor={s.preco} tom="tinta" />} onClick={() => setFolha(s)} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {servicos.erro && <Falha erro={servicos.erro} onTentar={servicos.recarregar} />}
      {servicos.carregando && <ListraPoste andando rotulo="Atualizando os serviços" />}
      {lista.length === 0 || criandoComuns ? (
        <>
          <ServicosComuns
            barbeariaId={barbeariaId}
            onComecar={() => setCriandoComuns(true)}
            onFim={() => { setCriandoComuns(false); servicos.recarregar(); }}
          />
          {!criandoComuns && (
            <Botao variante="secundario" onClick={() => setFolha('novo')}>
              Criar outro serviço
            </Botao>
          )}
        </>
      ) : (
        <>
          <Botao largo onClick={() => setFolha('novo')}>
            Novo serviço
          </Botao>
          {ativos.length > 0 && tabela(ativos)}
          {inativos.length > 0 && (
            <section aria-labelledby="titulo-desativados">
              <h2 id="titulo-desativados" className="mb-1 font-placa text-corpo font-semibold text-aco-forte">
                Desativados
              </h2>
              {tabela(inativos)}
            </section>
          )}
        </>
      )}

      <Folha aberta={folha !== null} titulo={emEdicao ? emEdicao.nome : 'Novo serviço'} onFechar={() => setFolha(null)}>
        <FormServico
          key={emEdicao?.id ?? 'novo'}
          barbeariaId={barbeariaId}
          servico={emEdicao}
          proximaOrdem={Math.max(0, ...lista.map((s) => s.ordem)) + 1}
          onSalvo={() => { setFolha(null); servicos.recarregar(); }}
        />
        {emEdicao && <Excecoes barbeariaId={barbeariaId} servico={emEdicao} />}
      </Folha>
    </div>
  );
}
