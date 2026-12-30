// "Converse com a Fran": a mesma atendente do WhatsApp, sem enviar nada e sem gravar na agenda.
import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Folha, ListraPoste } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { simularAtendimento, type FalaSimulada } from '../../lib/dados/franIa';
import { useAcao } from '../../lib/dados/util';

export default function Simulador({ barbeariaId }: { barbeariaId: string }) {
  const [aberta, setAberta] = useState(false);
  const [falas, setFalas] = useState<FalaSimulada[]>([]);
  const [estado, setEstado] = useState<unknown>(null);
  const [texto, setTexto] = useState('');
  const [pendente, setPendente] = useState<string | null>(null);
  const envio = useAcao(async (dito: string) => {
    setPendente(dito);
    try {
      const conversa: FalaSimulada[] = [...falas, { de: 'voce', texto: dito }];
      const r = await simularAtendimento(barbeariaId, conversa, estado);
      setFalas([...conversa, { de: 'fran', texto: r.texto, acoes: r.acoes }]);
      setEstado(r.estado);
      setTexto('');
    } finally {
      setPendente(null);
    }
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim()) void envio.executar(texto.trim());
  }
  const todas: FalaSimulada[] = pendente ? [...falas, { de: 'voce', texto: pendente }] : falas;

  return (
    <section aria-label="Simulador" className="flex flex-col gap-2">
      <Botao variante="secundario" largo onClick={() => setAberta(true)}>Converse com a Fran</Botao>
      <p className="text-apoio text-aco-forte">Teste o atendimento como se você fosse um cliente.</p>
      <Folha aberta={aberta} titulo="Simulação" onFechar={() => setAberta(false)}>
        <div className="flex flex-col gap-4">
          <Aviso>Isto é uma simulação: nada vai pelo WhatsApp e nada entra na agenda.</Aviso>
          <ul aria-label="Conversa simulada" aria-live="polite" className="flex flex-col gap-2">
            {todas.map((f, i) => (
              <li key={i} className={f.de === 'voce' ? 'ml-8' : 'mr-8'}>
                <div className={`whitespace-pre-line break-words rounded p-4 ${f.de === 'voce' ? 'bg-porcelana' : 'border border-linha bg-branco'}`}>
                  <span className="block text-apoio font-semibold text-aco-forte">{f.de === 'voce' ? 'Você (como cliente)' : 'Fran'}</span>
                  {f.texto}
                </div>
                {f.acoes?.map((a) => <p key={a} className="mt-1 text-apoio font-semibold text-azul-poste">Na vida real: {a}</p>)}
              </li>
            ))}
          </ul>
          {envio.executando && (
            <div><p role="status" className="text-apoio text-aco-forte">A Fran está respondendo…</p><ListraPoste andando rotulo="Respondendo" /></div>
          )}
          {envio.erro && <Aviso tipo="erro">{envio.erro}</Aviso>}
          <form onSubmit={enviar} className="flex flex-col gap-2">
            <label>
              <span className={CLASSE_ROTULO}>Sua mensagem</span>
              <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} placeholder="Ex.: tem horário amanhã?" className={`mt-1 block ${classeControle(false)}`} />
            </label>
            <Botao type="submit" largo carregando={envio.executando} disabled={!texto.trim()}>Enviar na simulação</Botao>
            {falas.length > 0 && (
              <Botao variante="texto" disabled={envio.executando} onClick={() => { setFalas([]); setEstado(null); envio.limparErro(); }}>Começar de novo</Botao>
            )}
          </form>
        </div>
      </Folha>
    </section>
  );
}
