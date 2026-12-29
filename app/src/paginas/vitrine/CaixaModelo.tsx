import { BarraInferior, Botao, Dinheiro, Linha, Topo } from '../../componentes/kit';

const ENTRADAS = [
  { forma: 'Dinheiro', quantas: 5, valor: 235 },
  { forma: 'Pix', quantas: 8, valor: 410 },
  { forma: 'Crédito', quantas: 3, valor: 180 },
  { forma: 'Débito', quantas: 2, valor: 95 },
];
const TROCO = 100;
const SANGRIA = 150;
const TOTAL = ENTRADAS.reduce((s, e) => s + e.valor, 0);
const ESPERADO = TROCO + ENTRADAS[0].valor - SANGRIA;

export default function CaixaModelo() {
  return (
    <div className="flex flex-1 shrink-0 flex-col">
      <Topo nome="Barbearia do Zé" tela="Caixa de hoje" fixo={false} />

      <div className="flex flex-col gap-4 p-4">
        <div>
          <h2 className="font-placa text-titulo font-semibold">Aberto desde 9h12</h2>
          <p className="text-aco-forte">
            Aberto por Diego com <Dinheiro valor={TROCO} tamanho="p" /> de troco.
          </p>
        </div>

        <section aria-label="Entradas">
          <div className="flex items-end justify-between border-b-2 border-tinta pb-1">
            <h3 className="font-semibold">Entradas</h3>
            <Dinheiro valor={TOTAL} tamanho="g" tom="verde" />
          </div>
          <ul className="divide-y divide-linha border-b border-linha">
            {ENTRADAS.map((e) => (
              <li key={e.forma}>
                <Linha titulo={e.forma} apoio={`${e.quantas} pagamentos`} valor={<Dinheiro valor={e.valor} />} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Saídas">
          <h3 className="border-b-2 border-tinta pb-1 font-semibold">Sangria</h3>
          <div className="border-b border-linha">
            <Linha titulo="Retirada para o cofre" apoio="13h05, Diego" valor={<Dinheiro valor={-SANGRIA} />} />
          </div>
        </section>

        <div className="bg-placa p-4 text-sobre-placa">
          <p className="opacity-80">Dinheiro esperado na gaveta</p>
          <Dinheiro valor={ESPERADO} tamanho="gg" className="!text-sobre-placa" />
          <p className="text-apoio opacity-80">Troco + dinheiro recebido − sangria</p>
        </div>

        <Botao largo>Fechar caixa</Botao>
      </div>

      <div className="barra-modelo sticky bottom-0 mt-auto">
        <BarraInferior demonstracao="Caixa" />
      </div>
    </div>
  );
}
