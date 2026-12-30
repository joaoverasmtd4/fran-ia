import { useState } from 'react';
import { Aviso, Botao, Folha, Vazio } from '../componentes/kit';
import { buscarCaixaAberto, useConsulta } from '../lib/dados';
import { catalogoClube, movimentoClube } from '../lib/dados/clube';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import CatalogoClube from './clube/Catalogo';
import ClientesClube from './clube/Clientes';
import Politicas from './clube/Politicas';
import Vender, { type Pedido } from './clube/Vender';

const ABAS = [['vender', 'Vender'], ['clientes', 'Clientes'], ['catalogo', 'Catálogo'], ['regras', 'Sinal e falta']] as const;

export default function Clube() {
  const { barbeariaId, unidadeId, papel, ehGestor, carregando, erro } = useUnidadeAtual();
  if (papel === 'barbeiro') {
    return <Vazio titulo="Seu perfil não tem acesso ao clube" texto="Peça ao dono, gerente ou recepção." />;
  }
  if (erro) return <Aviso tipo="erro" onTentar={() => window.location.reload()}>{erro}</Aviso>;
  if (!barbeariaId || !unidadeId) {
    return carregando ? <Carregando texto="Abrindo o clube…" /> : <Vazio titulo="Nenhuma unidade" texto="Cadastre uma unidade primeiro." />;
  }
  return <Tela key={unidadeId} barbeariaId={barbeariaId} unidadeId={unidadeId} gestor={ehGestor} />;
}

function Tela({ barbeariaId, unidadeId, gestor }: { barbeariaId: string; unidadeId: string; gestor: boolean }) {
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>('vender');
  const catalogo = useConsulta(() => catalogoClube(barbeariaId), [barbeariaId]);
  const mov = useConsulta(() => movimentoClube(barbeariaId), [barbeariaId]);
  const caixa = useConsulta(async () => ({ c: await buscarCaixaAberto(unidadeId) }), [unidadeId]);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const semCaixa = caixa.dados !== null && !caixa.dados.c;
  const falha = catalogo.erro ?? mov.erro ?? caixa.erro;

  function vender(p: Pedido) {
    caixa.recarregar();
    setPedido(p);
  }

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Partes do clube" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ABAS.map(([id, rotulo]) => (
          <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)}
            className={`min-h-12 rounded border font-semibold ${aba === id ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}>
            {rotulo}
          </button>
        ))}
      </nav>
      {falha && <Aviso tipo="erro" onTentar={() => { catalogo.recarregar(); mov.recarregar(); caixa.recarregar(); }}>{falha}</Aviso>}
      {semCaixa && aba !== 'regras' && (
        <Aviso>
          Não há caixa aberto: abra para poder receber.
          <div><Botao variante="texto" para="/caixa">Abrir o caixa</Botao></div>
        </Aviso>
      )}
      {aba === 'regras' ? <Politicas barbeariaId={barbeariaId} gestor={gestor} />
        : !catalogo.dados || !mov.dados ? (!falha && <Carregando texto="Carregando o clube…" />)
        : aba === 'vender' ? (
          <div className="flex flex-col gap-4">
            <p className="text-aco-forte">O dinheiro recebido entra no caixa aberto.</p>
            <Botao largo onClick={() => vender({ tipo: 'pacote' })}>Vender pacote</Botao>
            <Botao variante="secundario" largo onClick={() => vender({ tipo: 'plano' })}>Vender assinatura do clube</Botao>
            <Botao variante="secundario" largo onClick={() => vender({ tipo: 'vale' })}>Vender vale-presente</Botao>
          </div>
        ) : aba === 'clientes' ? <ClientesClube mov={mov.dados} gestor={gestor} onPedido={vender} onMudou={mov.recarregar} />
        : <CatalogoClube catalogo={catalogo.dados} barbeariaId={barbeariaId} gestor={gestor} onMudou={catalogo.recarregar} />}

      <Folha aberta={pedido !== null} titulo="Receber no balcão" onFechar={() => !ocupado && setPedido(null)}>
        {pedido && catalogo.dados && (
          <Vender pedido={pedido} barbeariaId={barbeariaId} unidadeId={unidadeId} catalogo={catalogo.dados}
            onOcupado={setOcupado} onVendido={mov.recarregar} />
        )}
      </Folha>
    </div>
  );
}
