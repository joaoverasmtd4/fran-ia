import { SO_ETAPA_1 } from '../lib/etapas';
import { useState } from 'react';
import { Botao, Caixinha, Linha } from '../componentes/kit';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { useSessao } from '../lib/sessao';
import { AvisoExemplo, VerExemplo } from './agenda/Exemplo';
import { aplicarClasseTema, salvarTema, temaAtual, type Tema } from '../lib/tema';

type Item = { titulo: string; apoio: string; para: string; gestor?: boolean; barbeiro?: boolean; etapa2?: boolean };
// Por assunto: a pessoa procura pelo que quer resolver.
const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: 'Dinheiro',
    itens: [
      { titulo: 'Meu dia', apoio: 'Sua agenda, comandas, comissão e meta', para: '/mais/meu-dia', barbeiro: true, etapa2: true },
      { titulo: 'Mentor', apoio: 'Saúde da barbearia e missão da semana', para: '/mais/mentor', gestor: true, etapa2: true },
      { titulo: 'Financeiro', apoio: 'Faturamento, despesas e lucro', para: '/mais/financeiro', gestor: true, etapa2: true },
      { titulo: 'Comissões e vales', apoio: 'Acerto de cada barbeiro', para: '/mais/comissoes', etapa2: true },
      { titulo: 'Metas', apoio: 'Alvo e quanto falta', para: '/mais/metas', etapa2: true },
    ],
  },
  {
    titulo: 'Trazer clientes',
    itens: [
      { titulo: 'WhatsApp e atendente', apoio: 'Conectar o número e as regras da Fran', para: '/mais/whatsapp', gestor: true, etapa2: true },
      { titulo: 'Conversas', apoio: 'O que a Fran está atendendo', para: '/mais/conversas', etapa2: true },
      { titulo: 'Clientes para recuperar', apoio: 'Quem chamou no WhatsApp e não marcou', para: '/mais/oportunidades', etapa2: true },
      { titulo: 'Tapa-furo e retorno', apoio: 'Vagas preenchidas e dinheiro recuperado', para: '/mais/tapa-furo', etapa2: true },
      { titulo: 'Promoções', apoio: 'Fidelidade, desconto e cashback', para: '/mais/promocoes', gestor: true, etapa2: true },
      { titulo: 'Clube, pacotes e vale-presente', apoio: 'Planos e venda no balcão', para: '/mais/clube', gestor: true, etapa2: true },
      { titulo: 'Link de agendamento', apoio: 'Para o cliente marcar sozinho', para: '/mais/link', gestor: true, etapa2: true },
      { titulo: 'Fila de espera', apoio: 'Quem chegou sem hora', para: '/mais/fila', etapa2: true },
    ],
  },
  {
    titulo: 'Minha barbearia',
    itens: [
      { titulo: 'Equipe e convites', apoio: 'Barbeiros, acessos e links de convite', para: '/mais/equipe', gestor: true },
      { titulo: 'Serviços e preços', apoio: 'Duração, preço e comissão', para: '/mais/servicos', gestor: true },
      { titulo: 'Horários da equipe', apoio: 'Jornada, pausa e folgas', para: '/mais/horarios', gestor: true },
      { titulo: 'Produtos e bebidas', apoio: 'Preço e estoque', para: '/mais/produtos', gestor: true },
    ],
  },
];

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
      {GRUPOS.map(({ titulo, itens }) => {
        const visiveis = itens.filter((x) => (!x.etapa2 || !SO_ETAPA_1) && (!x.gestor || ehGestor) && (!x.barbeiro || barbeiroId));
        if (!visiveis.length) return null;
        return (
          <section key={titulo} aria-label={titulo}>
            <h2 className="font-placa text-corpo font-semibold">{titulo}</h2>
            <ul className="divide-y divide-linha border-y border-linha">
              {visiveis.map((x) => (
                <li key={x.para}>
                  <Linha titulo={x.titulo} apoio={x.apoio} para={x.para} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-label="Conta">
        <h2 className="font-placa text-corpo font-semibold">Conta</h2>
        <ul className="divide-y divide-linha border-y border-linha">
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
      </section>

      <Botao variante="secundario" largo onClick={() => void sair()}>
        Sair
      </Botao>
    </div>
  );
}
