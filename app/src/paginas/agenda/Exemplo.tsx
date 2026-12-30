// Barbearia de exemplo (migração 0064): só montar quando !SO_ETAPA_1.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aviso, Botao, Folha, Linha, ListraPoste } from '../../componentes/kit';
import { useBarbearia } from '../../lib/barbearia';
import { apagarExemplo, criarExemplo, useEhExemplo } from '../../lib/dados/serieExemplo';
import { useAcao } from '../../lib/dados/util';

/** "Ver com dados de exemplo": linha (Mais) ou botão (agenda vazia). */
export function VerExemplo({ comoLinha = false }: { comoLinha?: boolean }) {
  const { trocar, recarregar, atual } = useBarbearia();
  const atualEhExemplo = useEhExemplo(atual?.barbearia_id ?? null);
  const navegar = useNavigate();
  const [aberta, setAberta] = useState(false);
  const criar = useAcao(criarExemplo);

  if (atualEhExemplo.dados !== false) return null;

  const abrir = async () => {
    const id = await criar.executar();
    if (!id) return;
    trocar(id);
    navegar('/');
    await recarregar();
  };

  return (
    <>
      {comoLinha ? (
        <Linha titulo="Ver com dados de exemplo" apoio="Uma barbearia fictícia, separada da sua" onClick={() => setAberta(true)} />
      ) : (
        <Botao variante="secundario" onClick={() => setAberta(true)}>
          Ver com dados de exemplo
        </Botao>
      )}
      <Folha aberta={aberta} titulo="Dados de exemplo" onFechar={() => setAberta(false)}>
        <div className="flex flex-col gap-4 text-left">
          <p>Abre uma barbearia fictícia, com equipe, clientes, agenda e vendas inventadas, para você ver o app cheio.</p>
          <p className="text-aco-forte">
            A sua barbearia não muda. O exemplo não envia WhatsApp e você pode apagar quando quiser.
          </p>
          {criar.erro && <Aviso tipo="erro">{criar.erro}</Aviso>}
          {criar.executando && (
            <div>
              <p role="status" className="mb-1 text-apoio text-aco-forte">Montando equipe, agenda e vendas…</p>
              <ListraPoste andando rotulo="Criando o exemplo" />
            </div>
          )}
          <Botao largo carregando={criar.executando} onClick={() => void abrir()}>
            {criar.executando ? 'Criando o exemplo…' : 'Abrir o exemplo'}
          </Botao>
        </div>
      </Folha>
    </>
  );
}

/** Faixa que aparece dentro da barbearia de exemplo, com o botão de apagar. */
export function AvisoExemplo() {
  const { atual, lista, ehDono, trocar, recarregar } = useBarbearia();
  const id = atual?.barbearia_id ?? null;
  const exemplo = useEhExemplo(id);
  const [aberta, setAberta] = useState(false);
  const navegar = useNavigate();
  const apagar = useAcao(async (alvo: string) => {
    await apagarExemplo(alvo);
    return true;
  });

  if (!id || !exemplo.dados) return null;
  const outra = lista.find((l) => l.barbearia_id !== id);

  const confirmar = async () => {
    if (!(await apagar.executar(id))) return;
    if (outra) trocar(outra.barbearia_id);
    navegar('/');
    await recarregar();
  };

  return (
    <div className="rounded border border-aco bg-branco p-4">
      <p className="font-semibold">Você está no exemplo: nada aqui é real.</p>
      <div className="flex flex-wrap gap-x-4">
        {outra && (
          <Botao
            variante="texto"
            onClick={() => {
              trocar(outra.barbearia_id);
              navegar('/');
            }}
          >
            Voltar para {outra.nome}
          </Botao>
        )}
        {ehDono && (
          <Botao variante="texto" className="!text-vermelho-poste" onClick={() => setAberta(true)}>
            Apagar o exemplo
          </Botao>
        )}
      </div>
      <Folha aberta={aberta} titulo="Apagar o exemplo" onFechar={() => setAberta(false)}>
        <div className="flex flex-col gap-4">
          <p>
            Apaga a barbearia de exemplo e tudo o que está nela, inclusive o que você tiver cadastrado ali. A sua
            barbearia não é afetada.
          </p>
          {apagar.erro && <Aviso tipo="erro">{apagar.erro}</Aviso>}
          {apagar.executando && <ListraPoste andando rotulo="Apagando o exemplo" />}
          <Botao variante="perigo" largo carregando={apagar.executando} onClick={() => void confirmar()}>
            {apagar.executando ? 'Apagando…' : 'Sim, apagar o exemplo'}
          </Botao>
          <Botao variante="secundario" largo disabled={apagar.executando} onClick={() => setAberta(false)}>
            Manter
          </Botao>
        </div>
      </Folha>
    </div>
  );
}
