import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { CLASSE_ROTULO, classeControle } from './campoBase';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  rotulo: string;
  erro?: string | null;
  ajuda?: string;
  /** Botão ao lado do campo (ex.: "Mostrar" na senha). */
  acao?: ReactNode;
};

type Props = Base &
  (
    | {
        tipo?: 'texto';
        type?: 'text' | 'email' | 'password' | 'search';
        value?: string;
        onChange?: InputHTMLAttributes<HTMLInputElement>['onChange'];
      }
    | { tipo: 'telefone'; valor: string; onValor: (texto: string) => void }
    | { tipo: 'dinheiro'; valor: number | null; onValor: (reais: number | null) => void }
  );

// Só enfeita o que se digita; quem valida e acrescenta o 55 é o banco (normalizar_telefone).
export function mascararTelefone(texto: string): string {
  if (texto.trim().startsWith('+')) return texto;
  let d = texto.replace(/\D/g, '').replace(/^0+/, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length > 11 || d.length <= 2) return d;
  const ddd = d.slice(0, 2);
  const numero = d.slice(2);
  if (numero.length <= 4) return `(${ddd}) ${numero}`;
  const corte = numero.length > 8 ? 5 : 4;
  return `(${ddd}) ${numero.slice(0, corte)}-${numero.slice(corte)}`;
}

const formatoDinheiro = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Campo = forwardRef(function Campo(props: Props, ref: Ref<HTMLInputElement>) {
  const gerado = useId();
  const { rotulo, erro, ajuda, acao, id = gerado, className = '', ...resto } = props;
  const idApoio = `${id}-apoio`;
  const comum = {
    id,
    ref,
    'aria-invalid': erro ? true : undefined,
    'aria-describedby': erro || ajuda ? idApoio : undefined,
    className: `${classeControle(Boolean(erro))} ${className}`,
  };

  let controle: ReactNode;
  if (resto.tipo === 'telefone') {
    const { tipo: _tipo, valor, onValor, ...input } = resto;
    controle = (
      <input
        {...input}
        {...comum}
        type="tel"
        inputMode="tel"
        value={valor}
        onChange={(e) => {
          const novo = e.target.value;
          // Apagando, não reaplica a máscara: senão o parêntese volta e trava o cursor.
          onValor(novo.length < valor.length ? novo : mascararTelefone(novo));
        }}
      />
    );
  } else if (resto.tipo === 'dinheiro') {
    const { tipo: _tipo, valor, onValor, ...input } = resto;
    controle = (
      <div className="relative">
        <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 font-placa text-corpo text-aco-forte">
          R$
        </span>
        <input
          {...input}
          {...comum}
          type="text"
          inputMode="numeric"
          className={`${comum.className} pl-12 text-right font-placa !text-corpo`}
          value={valor === null ? '' : formatoDinheiro.format(valor)}
          placeholder="0,00"
          onChange={(e) => {
            // Digita-se como na maquininha: os dois últimos algarismos são os centavos.
            const digitos = e.target.value.replace(/\D/g, '').slice(0, 12);
            onValor(digitos ? Number(digitos) / 100 : null);
          }}
        />
      </div>
    );
  } else {
    const { tipo: _tipo, type = 'text', ...input } = resto;
    controle = <input {...input} {...comum} type={type} />;
  }

  return (
    <div>
      <label htmlFor={id} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <div className="mt-1 flex gap-2">
        <div className="min-w-0 flex-1">{controle}</div>
        {acao}
      </div>
      {(erro || ajuda) && (
        <p id={idApoio} role={erro ? 'alert' : undefined} className={`mt-1 text-apoio ${erro ? 'text-vermelho-poste' : 'text-aco-forte'}`}>
          {erro || ajuda}
        </p>
      )}
    </div>
  );
});

export default Campo;
