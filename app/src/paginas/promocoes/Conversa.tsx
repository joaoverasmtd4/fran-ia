// "Criar com a Fran": conversa curta. Só entrega a regra para o formulário; quem salva e ativa é o dono.
import { useState, type FormEvent } from 'react';
import { Aviso, Botao, ListraPoste } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { criarComFran, type Fala, type RespostaPromo } from '../../lib/dados/franIa';
import type { Nomes } from '../../lib/dados/promocoes';
import { useAcao } from '../../lib/dados/util';
import { frase, type Regra } from './regra';

export default function Conversa({ barbeariaId, nomes, onUsar }: {
  barbeariaId: string; nomes: Nomes; onUsar: (nome: string, regra: Regra) => void;
}) {
  const [falas, setFalas] = useState<Fala[]>([]);
  const [texto, setTexto] = useState('');
  const [ultima, setUltima] = useState<RespostaPromo | null>(null);
  const envio = useAcao(async (conversa: Fala[]) => {
    const r = await criarComFran(barbeariaId, conversa);
    const dito = [r.explicacao, ...(r.perguntas ?? []), r.regra ? r.resumo || frase(r.regra, nomes) : '']
      .filter(Boolean).join('\n');
    setFalas([...conversa, { de: 'fran', texto: dito || 'Não entendi. Pode explicar de outro jeito?' }]);
    setUltima(r);
    setTexto('');
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim()) void envio.executar([...falas, { de: 'dono', texto: texto.trim() }]);
  }

  return (
    <div className="flex flex-col gap-4">
      {falas.length === 0 && (
        <p className="text-aco-forte">Conte com as suas palavras o que o cliente precisa fazer e o que ele ganha. Nada é ativado sem você aprovar.</p>
      )}
      {falas.length > 0 && (
        <ul aria-label="Conversa" aria-live="polite" className="flex flex-col gap-2">
          {falas.map((f, i) => (
            <li key={i} className={`max-w-full whitespace-pre-line break-words rounded p-4 ${f.de === 'dono' ? 'ml-8 bg-porcelana' : 'mr-8 border border-linha bg-branco'}`}>
              <span className="block text-apoio font-semibold text-aco-forte">{f.de === 'dono' ? 'Você' : 'Fran'}</span>
              {f.texto}
            </li>
          ))}
        </ul>
      )}
      {ultima?.situacao === 'sem_peca' && ultima.peca_registrada && (
        <Aviso>Anotei o pedido da peça que falta para avaliarmos.</Aviso>
      )}
      {ultima?.regra && (
        <section className="flex flex-col gap-2 border-y border-linha py-4">
          <h3 className="font-placa text-corpo font-semibold">{ultima.situacao === 'sem_peca' ? 'O mais próximo que dá para fazer' : 'O que eu montei'}</h3>
          <p>{frase(ultima.regra, nomes)}</p>
          <Botao largo disabled={envio.executando} onClick={() => onUsar(ultima.nome ?? 'Promoção nova', ultima.regra!)}>Conferir e simular</Botao>
        </section>
      )}
      {envio.erro && <Aviso tipo="erro">{envio.erro}</Aviso>}
      {envio.executando && (
        <div><p role="status" className="text-apoio text-aco-forte">A Fran está montando…</p><ListraPoste andando rotulo="Montando a promoção" /></div>
      )}
      <form onSubmit={enviar} className="flex flex-col gap-2">
        <label>
          <span className={CLASSE_ROTULO}>{falas.length ? 'Responder ou ajustar' : 'Que promoção você quer?'}</span>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={800} className={`mt-1 block py-2 ${classeControle(false)}`} />
        </label>
        <Botao type="submit" variante={ultima?.regra ? 'secundario' : 'principal'} largo carregando={envio.executando} disabled={!texto.trim()}>Enviar para a Fran</Botao>
      </form>
    </div>
  );
}
