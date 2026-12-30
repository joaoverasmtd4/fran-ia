import { useState } from 'react';
import { BarraInferior, Bilhete, Botao, Dinheiro, Etiqueta, Folha, Topo } from '../../componentes/kit';

const ITENS = [
  { id: '1', nome: 'Corte degradê', apoio: 'Serviço, Rafael', valor: 45 },
  { id: '2', nome: 'Barba com toalha quente', apoio: 'Serviço, Rafael', valor: 35 },
  { id: '3', nome: 'Pomada modeladora', apoio: 'Produto, vendido por Rafael', valor: 38 },
  { id: '4', nome: 'Refrigerante lata', apoio: 'Produto, vendido por Diego', valor: 6 },
];
const AJUSTES = [
  { rotulo: 'Desconto', valor: -9 },
  { rotulo: 'Gorjeta', valor: 10 },
];
const TOTAL = ITENS.reduce((s, i) => s + i.valor, 0) + AJUSTES.reduce((s, a) => s + a.valor, 0);
const PAGO = 75;
const COMO: Record<string, string> = { Dinheiro: 'em dinheiro', Pix: 'no Pix', Crédito: 'no crédito', Débito: 'no débito' };
const FORMAS = Object.keys(COMO);

function Pagamento() {
  const [forma, setForma] = useState('Dinheiro');
  return (
    <div className="flex flex-col gap-4">
      <dl>
        <div className="flex justify-between gap-4 text-aco-forte">
          <dt>Total da comanda</dt>
          <dd>
            <Dinheiro valor={TOTAL} tamanho="p" />
          </dd>
        </div>
        <div className="flex justify-between gap-4 text-aco-forte">
          <dt>Já pago no Pix</dt>
          <dd>
            <Dinheiro valor={PAGO} tamanho="p" />
          </dd>
        </div>
        <div className="mt-1 flex items-end justify-between gap-4 border-t border-dashed border-aco pt-2">
          <dt className="pb-1 font-placa text-titulo font-semibold">Falta</dt>
          <dd>
            <Dinheiro valor={TOTAL - PAGO} tamanho="gg" />
          </dd>
        </div>
      </dl>
      <div role="group" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
        {FORMAS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={forma === f}
            onClick={() => setForma(f)}
            className={`min-h-14 rounded border text-corpo font-semibold ${
              forma === f ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <Botao largo>Receber {COMO[forma]}</Botao>
    </div>
  );
}

function Comanda({ onFechar }: { onFechar: () => void }) {
  return (
    <div className="p-4">
      <Bilhete
        titulo="Marcos Vinícius"
        apoio="Comanda 128, aberta às 14h02"
        etiqueta={<Etiqueta status="aberta" />}
        itens={ITENS}
        ajustes={AJUSTES}
        total={TOTAL}
      >
        <Botao variante="secundario" largo>
          Adicionar item
        </Botao>
        <Botao largo onClick={onFechar}>
          Fechar comanda
        </Botao>
      </Bilhete>
    </div>
  );
}

export default function ComandaModelo() {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="flex flex-1 shrink-0 flex-col">
      <Topo nome="Barbearia do Zé" tela="Comanda" fixo={false} />
      <Comanda onFechar={() => setAberta(true)} />
      <div className="barra-modelo sticky bottom-0 mt-auto">
        <BarraInferior demonstracao="Comandas" />
      </div>
      <Folha aberta={aberta} titulo="Pagamento" onFechar={() => setAberta(false)}>
        <Pagamento />
      </Folha>
    </div>
  );
}

/** A folha de pagamento já aberta, parada, para avaliar o visual. */
export function PagamentoModelo() {
  return (
    <div className="flex flex-1 shrink-0 flex-col">
      <Topo nome="Barbearia do Zé" tela="Comanda" fixo={false} />
      <div className="flex flex-1 flex-col justify-end bg-placa/50 pt-16">
        <Folha contida aberta titulo="Pagamento" onFechar={() => undefined}>
          <Pagamento />
        </Folha>
      </div>
    </div>
  );
}
