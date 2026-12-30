type Props = {
  nome: string;
  /** Cor do barbeiro em hexadecimal (#RRGGBB). */
  cor?: string | null;
  tamanho?: 'p' | 'm';
};

// Escolhe letra clara ou escura conforme a cor do barbeiro, para não sumir.
function letraSobre(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? '#131A2A' : '#FFFFFF';
}

export default function Bolinha({ nome, cor, tamanho = 'm' }: Props) {
  const fundo = cor && /^#[0-9a-f]{6}$/i.test(cor) ? cor : '#8A93A6';
  return (
    <span
      role="img"
      aria-label={nome}
      title={nome}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-placa font-semibold ${
        tamanho === 'p' ? 'h-8 w-8 text-corpo' : 'h-10 w-10 text-titulo'
      }`}
      style={{ backgroundColor: fundo, color: letraSobre(fundo) }}
    >
      {nome.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
