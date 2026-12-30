import { SO_ETAPA_1 } from '../lib/etapas';
import { useState } from 'react';
import { Botao, Caixinha, Linha } from '../componentes/kit';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { useSessao } from '../lib/sessao';
import { AvisoExemplo, VerExemplo } from './agenda/Exemplo';
import { aplicarClasseTema, salvarTema, temaAtual, type Tema } from '../lib/tema';

export default function Mais() {
  const { sair } = useSessao();
  const { lista, atual, ehGestor, barbeiro_id: barbeiroId, trocar } = useBarbearia();
  const [mostrarTroca, setMostrarTroca] = useState(false);
  const [tema, setTema] = useState<Tema>(temaAtual);

  function mudarTema(novo: Tema) {
    aplicarClasseTema(novo);
    salvarTema(novo);
    setTema(novo);
  }

  return (
    <div className="flex flex-col gap-6">
      {!SO_ETAPA_1 && <AvisoExemplo />}
      <ul aria-label="Conta" className="divide-y divide-linha border-y border-linha">
        {barbeiroId && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Meu dia" apoio="Sua agenda, comandas, comissão e meta" para="/mais/meu-dia" />
          </li>
        )}
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Mentor" apoio="Saúde da barbearia e missão da semana" para="/mais/mentor" />
          </li>
        )}
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Financeiro" apoio="Faturamento, despesas e lucro" para="/mais/financeiro" />
          </li>
        )}
        {!SO_ETAPA_1 && (
          <li>
          <Linha titulo="Comissões e vales" apoio="Acerto de cada barbeiro" para="/mais/comissoes" />
        </li>
        )}
        {!SO_ETAPA_1 && (
          <li>
          <Linha titulo="Metas" apoio="Alvo e quanto falta" para="/mais/metas" />
        </li>
        )}
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="WhatsApp e atendente" apoio="Conectar o número e as regras da Fran" para="/mais/whatsapp" />
          </li>
        )}
        {!SO_ETAPA_1 && (
          <li>
          <Linha titulo="Conversas" apoio="O que a Fran está atendendo" para="/mais/conversas" />
        </li>
        )}
        {!SO_ETAPA_1 && (
          <li>
          <Linha titulo="Tapa-furo e retorno" apoio="Vagas preenchidas e dinheiro recuperado" para="/mais/tapa-furo" />
        </li>
        )}
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Promoções" apoio="Fidelidade, desconto e cashback" para="/mais/promocoes" />
          </li>
        )}
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Clube, pacotes e vale-presente" apoio="Planos e venda no balcão" para="/mais/clube" />
          </li>
        )}
        {!SO_ETAPA_1 && (
          <li>
          <Linha titulo="Fila de espera" apoio="Quem chegou sem hora" para="/mais/fila" />
        </li>
        )}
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
        {ehGestor && !SO_ETAPA_1 && (
          <li>
            <Linha titulo="Link de agendamento" apoio="Para o cliente marcar sozinho" para="/mais/link" />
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

        {!SO_ETAPA_1 && (
          <li className="empty:hidden">
            <VerExemplo comoLinha />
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
