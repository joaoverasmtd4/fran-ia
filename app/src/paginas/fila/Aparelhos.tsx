import { useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Folha, Linha, ListraPoste, Selecao } from '../../componentes/kit';
import { novoIdTentativa, useAcao, useConsulta, ymdDoInstante } from '../../lib/dados/util';
import { criarAparelho, listarAparelhos, revogarAparelho, type TipoAparelho } from '../../lib/dados/aparelhos';
import { copiar } from '../publico/util';

const NOMES: Record<string, string> = { tv: 'Tela de TV', totem: 'Totem' };
const dia = (iso: string, fuso: string) => ymdDoInstante(iso, fuso).split('-').reverse().join('/');

/** Endereços da TV e do totem desta unidade (dono e gerente). */
export default function Aparelhos({ unidadeId, fuso }: { unidadeId: string; fuso: string }) {
  const lista = useConsulta(() => listarAparelhos(unidadeId), [unidadeId]);
  const [aberta, setAberta] = useState(false);
  const [tipo, setTipo] = useState<TipoAparelho>('tv');
  const [nome, setNome] = useState('');
  const [link, setLink] = useState<{ endereco: string; tipo: TipoAparelho } | null>(null);
  const [copiado, setCopiado] = useState<boolean | null>(null);
  const [revogar, setRevogar] = useState<{ id: string; nome: string } | null>(null);
  const tentativa = useRef<{ chave: string; id: string } | null>(null);

  const criar = useAcao(async () => {
    const n = nome.trim() || NOMES[tipo];
    const chave = `${tipo} ${n}`;
    if (tentativa.current?.chave !== chave) tentativa.current = { chave, id: novoIdTentativa() };
    const r = await criarAparelho(unidadeId, n, tipo, tentativa.current.id);
    tentativa.current = null;
    lista.recarregar();
    if (!r.token) throw new Error('Este endereço já foi criado. Revogue e crie outro para vê-lo.');
    setCopiado(null);
    setLink({ endereco: `${window.location.origin}/${tipo}/${r.token}`, tipo });
    setNome('');
  });
  const tirar = useAcao(async (id: string) => {
    await revogarAparelho(id);
    setRevogar(null);
    lista.recarregar();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    void criar.executar();
  }

  return (
    <section aria-label="TV e totem">
      <h3 className="border-b-2 border-tinta pb-1 font-semibold">TV e totem</h3>
      {lista.erro && <Aviso tipo="erro" onTentar={lista.recarregar}>{lista.erro}</Aviso>}
      {lista.carregando && <ListraPoste andando rotulo="Carregando os aparelhos" />}
      {lista.dados?.length === 0 && (
        <p className="border-b border-linha py-4 text-aco-forte">
          Mostre a fila numa TV ou deixe um tablet na entrada para o cliente entrar na fila sozinho.
        </p>
      )}
      <ul className="divide-y divide-linha border-b border-linha">
        {lista.dados?.map((a) => (
          <li key={a.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Linha titulo={a.nome}
                apoio={`${NOMES[a.tipo]}, ${a.ultimo_acesso ? `usado em ${dia(a.ultimo_acesso, fuso)}` : 'nunca aberto'}`} />
            </div>
            <Botao variante="texto" aria-label={`Revogar ${a.nome}`} onClick={() => setRevogar(a)}>Revogar</Botao>
          </li>
        ))}
      </ul>
      <Botao variante="secundario" largo className="mt-2" onClick={() => { setLink(null); setAberta(true); }}>
        Criar endereço de TV ou totem
      </Botao>

      <Folha aberta={aberta} titulo={link ? 'Endereço criado' : 'Novo endereço'} onFechar={() => !criar.executando && setAberta(false)}>
        {link ? (
          <div className="space-y-4">
            <p>Abra este endereço {link.tipo === 'tv' ? 'no navegador da TV' : 'no navegador do tablet'}. Ele aparece só agora: copie antes de fechar.</p>
            <p className="break-all rounded border border-linha bg-branco p-4 text-apoio">{link.endereco}</p>
            <Botao largo onClick={async () => setCopiado(await copiar(link.endereco))}>
              {copiado ? 'Endereço copiado' : 'Copiar endereço'}
            </Botao>
            {copiado === false && <p className="text-apoio">Não deu para copiar. Segure o endereço acima e copie.</p>}
            <Botao variante="secundario" largo href={link.endereco}>Abrir aqui para testar</Botao>
          </div>
        ) : (
          <form onSubmit={enviar} noValidate className="space-y-4">
            <Selecao rotulo="Aparelho" value={tipo} onChange={(e) => setTipo(e.target.value as TipoAparelho)}
              opcoes={[{ valor: 'tv', rotulo: 'Tela de TV (mostra a fila)' }, { valor: 'totem', rotulo: 'Totem (o cliente toca)' }]} />
            <Campo rotulo="Nome (opcional)" value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)}
              ajuda="Ex.: TV da recepção" />
            {criar.erro && <Aviso tipo="erro">{criar.erro}</Aviso>}
            <Botao largo type="submit" carregando={criar.executando}>{criar.executando ? 'Criando…' : 'Criar endereço'}</Botao>
          </form>
        )}
      </Folha>
      <Folha aberta={revogar !== null} titulo="Revogar o endereço?" onFechar={() => !tirar.executando && setRevogar(null)}>
        {revogar && (
          <div className="space-y-4">
            <p>O aparelho "{revogar.nome}" para de funcionar na hora. Para voltar, crie um endereço novo.</p>
            {tirar.erro && <Aviso tipo="erro">{tirar.erro}</Aviso>}
            <Botao variante="perigo" largo carregando={tirar.executando} onClick={() => void tirar.executar(revogar.id)}>
              {tirar.executando ? 'Revogando…' : 'Sim, revogar'}
            </Botao>
          </div>
        )}
      </Folha>
    </section>
  );
}
