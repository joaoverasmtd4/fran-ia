import { useState } from 'react';
import { Botao, Caixinha, Linha } from '../componentes/kit';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { useSessao } from '../lib/sessao';
import { aplicarClasseTema, salvarTema, temaAtual, type Tema } from '../lib/tema';

export default function Mais() {
  const { sair } = useSessao();
  const { lista, atual, ehGestor, trocar } = useBarbearia();
  const [mostrarTroca, setMostrarTroca] = useState(false);
  const [tema, setTema] = useState<Tema>(temaAtual);

  function mudarTema(novo: Tema) {
    aplicarClasseTema(novo);
    salvarTema(novo);
    setTema(novo);
  }

  return (
    <div className="flex flex-col gap-6">
      <ul aria-label="Conta" className="divide-y divide-linha border-y border-linha">
        {ehGestor && (
          <li>
            <Linha titulo="Equipe e convites" apoio="Barbeiros, acessos e links de convite" para="/mais/equipe" />
          </li>
        )}
        {ehGestor && (
          <li>
            <Linha titulo="Serviços e preços" apoio="Duração, preço e comissão" para="/mais/servicos" />
          </li>
        )}
        {ehGestor && (
          <li>
            <Linha titulo="Horários da equipe" apoio="Jornada, pausa e folgas" para="/mais/horarios" />
          </li>
        )}
        {ehGestor && (
          <li>
            <Linha titulo="Produtos e bebidas" apoio="Preço e estoque" para="/mais/produtos" />
          </li>
        )}

        {lista.length > 1 && (
          <li>
            <Linha
              titulo="Trocar de barbearia"
              apoio={atual?.nome}
              onClick={() => setMostrarTroca((v) => !v)}
              aria-expanded={mostrarTroca}
            />
            {mostrarTroca && (
              <ul className="divide-y divide-linha border-t border-linha pl-4">
                {lista.map((linha) => {
                  const ehAtual = linha.barbearia_id === atual?.barbearia_id;
                  return (
                    <li key={linha.barbearia_id}>
                      <Linha
                        titulo={linha.nome}
                        apoio={rotuloPapel(linha.papel)}
                        valor={ehAtual && <span className="text-apoio font-semibold text-azul-poste">Atual</span>}
                        onClick={() => {
                          trocar(linha.barbearia_id);
                          setMostrarTroca(false);
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        )}

        <li>
          <Linha titulo="Nova barbearia" para="/comecar" />
        </li>
        <li className="py-1">
          <Caixinha rotulo="Tema escuro" checked={tema === 'escuro'} onChange={(e) => mudarTema(e.target.checked ? 'escuro' : 'claro')} />
        </li>
      </ul>

      <Botao variante="secundario" largo onClick={() => void sair()}>
        Sair
      </Botao>
    </div>
  );
}
