type Props = {
  /** Listras em movimento = "está acontecendo" (carregando, salvando, enviando). */
  andando?: boolean;
  /** Texto lido por leitor de tela enquanto anda. */
  rotulo?: string;
  className?: string;
};

export default function ListraPoste({ andando = false, rotulo, className = '' }: Props) {
  return (
    <div
      className={`listra-poste ${andando ? 'listra-andando' : ''} ${className}`}
      {...(andando && rotulo ? { role: 'progressbar', 'aria-label': rotulo } : { 'aria-hidden': true })}
    />
  );
}
