import { gerarQr } from './qr';

export default function Qr({ texto, rotulo, grande = false }: { texto: string; rotulo: string; grande?: boolean }) {
  const m = gerarQr(texto);
  if (!m) return <p className="text-corpo">Este endereço é comprido demais para o QR code.</p>;
  const n = m.length + 8; // margem branca de 4 módulos
  const traco = m.flatMap((linha, y) => linha.map((e, x) => (e ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={rotulo} shapeRendering="crispEdges" className={`h-auto w-full ${grande ? '' : 'max-w-[260px]'}`}>
      <rect width={n} height={n} fill="#fff" />
      <path d={traco} fill="#000" />
    </svg>
  );
}
