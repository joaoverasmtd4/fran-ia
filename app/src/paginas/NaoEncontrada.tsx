import { Link } from 'react-router-dom';

export default function NaoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-fundo p-4 text-center text-texto">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <Link
        to="/"
        className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-destaque px-4 font-semibold text-sobre-destaque"
      >
        Voltar para o Início
      </Link>
    </main>
  );
}
