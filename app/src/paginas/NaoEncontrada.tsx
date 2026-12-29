import { Botao, ListraPoste } from '../componentes/kit';

export default function NaoEncontrada() {
  return (
    <div className="min-h-dvh">
      <ListraPoste />
      <main className="mx-auto flex w-full max-w-sm flex-col items-start gap-4 p-4 pt-16">
        <h1 className="font-placa text-titulo font-semibold">Página não encontrada</h1>
        <Botao para="/">Voltar para a agenda</Botao>
      </main>
    </div>
  );
}
