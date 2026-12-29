import { useBarbearia } from './barbearia';
import { buscarBarbearia, FUSO_PADRAO, useConsulta, useUnidades } from './dados';

// Barbearia, unidade e fuso que as telas do dia a dia usam (por enquanto, a primeira unidade).
export function useUnidadeAtual() {
  const { atual, papel, barbeiro_id: barbeiroId, ehGestor, ehDono } = useBarbearia();
  const barbeariaId = atual?.barbearia_id ?? null;
  const unidades = useUnidades(barbeariaId);
  const casa = useConsulta(barbeariaId ? () => buscarBarbearia(barbeariaId) : null, [barbeariaId]);
  return {
    barbeariaId,
    unidadeId: unidades.dados?.[0]?.id ?? null,
    fuso: casa.dados?.fuso ?? FUSO_PADRAO,
    papel,
    barbeiroId,
    ehGestor,
    ehDono,
    carregando: unidades.carregando || casa.carregando,
    erro: unidades.erro ?? casa.erro,
  };
}
