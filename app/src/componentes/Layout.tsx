import { Outlet, useLocation } from 'react-router-dom';
import { diasRestantesTeste, useBarbearia } from '../lib/barbearia';
import { BarraInferior, ITENS_MENU, Topo } from './kit';

const TITULOS: Record<string, string> = {
  '/': 'Agenda',
  '/mais/equipe': 'Equipe e convites',
  '/mais/servicos': 'Serviços e preços',
  '/mais/horarios': 'Horários da equipe',
  '/mais/produtos': 'Produtos e bebidas',
  '/mais/financeiro': 'Financeiro',
  '/mais/comissoes': 'Comissões e vales',
  '/mais/meu-dia': 'Meu dia',
  '/mais/metas': 'Metas',
  '/mais/promocoes': 'Promoções',
  '/mais/mentor': 'Mentor',
  '/mais/whatsapp': 'WhatsApp e atendente',
  '/mais/conversas': 'Conversas',
  '/mais/tapa-furo': 'Tapa-furo e retorno',
  '/mais/clube': 'Clube, pacotes e vale-presente',
  '/mais/fila': 'Fila de espera',
  '/mais/link': 'Link de agendamento',
};

export default function Layout() {
  const { pathname } = useLocation();
  const { atual } = useBarbearia();
  const diasTeste = diasRestantesTeste(atual);

  const titulo =
    TITULOS[pathname] ?? ITENS_MENU.find((item) => item.caminho !== '/' && pathname.startsWith(item.caminho))?.rotulo ?? 'Agenda';

  return (
    <div className="flex min-h-dvh flex-col">
      <Topo nome={atual?.nome ?? 'Fran IA'} tela={titulo} />

      {diasTeste !== null && (
        <p role="status" className="border-b border-linha bg-branco px-4 py-2 text-center text-apoio">
          Teste grátis: faltam {diasTeste} {diasTeste === 1 ? 'dia' : 'dias'}
        </p>
      )}

      <main className="mx-auto w-full max-w-conteudo flex-1 p-4 pb-32 sm:px-6">
        <Outlet />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20">
        <BarraInferior />
      </div>
    </div>
  );
}
