import { Aviso, ListraPoste, Vazio } from '../../componentes/kit';

export function SemAcesso() {
  return <Vazio titulo="Sem acesso" texto="Seu perfil não tem acesso a esta tela." />;
}

export function Carregando({ texto }: { texto: string }) {
  return (
    <div>
      <p role="status" className="mb-2 text-apoio text-aco-forte">
        {texto}
      </p>
      <ListraPoste andando rotulo={texto} />
    </div>
  );
}

export function Falha({ erro, onTentar }: { erro: string; onTentar: () => void }) {
  return (
    <Aviso tipo="erro" onTentar={onTentar}>
      {erro}
    </Aviso>
  );
}
