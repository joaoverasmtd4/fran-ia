import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo } from '../../componentes/kit';
import { ajustarComanda, paraCentavos, useAcao } from '../../lib/dados';

type Props = {
  comandaId: string;
  subtotal: number;
  desconto: number;
  descontoPct: number | null;
  gorjeta: number;
  onSalvo: () => void;
};

// O banco trata desconto ausente como zero: os dois ajustes vão sempre juntos.
export default function Ajustes({ comandaId, subtotal, desconto, descontoPct, gorjeta, onSalvo }: Props) {
  const [modo, setModo] = useState<'valor' | 'pct'>(descontoPct !== null ? 'pct' : 'valor');
  const [valor, setValor] = useState<number | null>(descontoPct === null && desconto > 0 ? desconto : null);
  const [pct, setPct] = useState(descontoPct !== null ? String(descontoPct).replace('.', ',') : '');
  const [extra, setExtra] = useState<number | null>(gorjeta > 0 ? gorjeta : null);
  const salvarNoBanco = useAcao(async (ajuste: Parameters<typeof ajustarComanda>[1]) => {
    await ajustarComanda(comandaId, ajuste);
    return true;
  });

  const numeroPct = pct.trim() === '' ? null : Number(pct.replace(',', '.'));
  const erroPct = modo === 'pct' && numeroPct !== null && !(numeroPct >= 0 && numeroPct <= 100) ? 'Informe de 0 a 100.' : null;
  const erroValor = modo === 'valor' && (valor ?? 0) > subtotal ? 'O desconto passa do valor dos itens.' : null;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (erroPct || erroValor) return;
    const ok = await salvarNoBanco.executar({
      descontoCentavos: modo === 'valor' && valor ? paraCentavos(valor) : undefined,
      descontoPct: modo === 'pct' && numeroPct ? numeroPct : undefined,
      gorjetaCentavos: paraCentavos(extra),
    });
    if (ok) onSalvo();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div role="group" aria-label="Tipo de desconto" className="grid grid-cols-2 gap-2">
        {(['valor', 'pct'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={modo === m}
            onClick={() => setModo(m)}
            className={`min-h-12 rounded border font-semibold ${modo === m ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}
          >
            {m === 'valor' ? 'Desconto em R$' : 'Desconto em %'}
          </button>
        ))}
      </div>
      {modo === 'valor' ? (
        <Campo tipo="dinheiro" rotulo="Desconto" valor={valor} onValor={setValor} erro={erroValor} />
      ) : (
        <Campo rotulo="Desconto em %" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} erro={erroPct} />
      )}
      <Campo tipo="dinheiro" rotulo="Gorjeta" valor={extra} onValor={setExtra} />
      {salvarNoBanco.erro && <Aviso tipo="erro">{salvarNoBanco.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvarNoBanco.executando}>
        {salvarNoBanco.executando ? 'Salvando…' : 'Salvar'}
      </Botao>
    </form>
  );
}
