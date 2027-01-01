import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Aviso, Botao, ListraPoste, Vazio } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { useEhExemplo } from '../lib/dados/serieExemplo';
import { buscarBarbearia } from '../lib/dados';
import { useConsulta } from '../lib/dados/util';
import Qr from './publico/Qr';
import { copiar } from './publico/util';

// Na impressão sai só a folha A4: o app inteiro some e a folha, que mora fora dele, aparece.
const IMPRESSAO = `.folha-qr { display: none; }
@media print {
  @page { size: A4 portrait; margin: 16mm; }
  body { background: #fff !important; }
  body::before { display: none; }
  #root { display: none !important; }
  .folha-qr { display: flex; color: #000; }
  .folha-qr svg { width: 14cm; max-width: 100%; }
}`;

export default function LinkPublico() {
  const { atual, ehGestor } = useBarbearia();
  const id = atual?.barbearia_id ?? null;
  const casa = useConsulta(ehGestor && id ? () => buscarBarbearia(id) : null, [id, ehGestor]);
  const exemplo = useEhExemplo(id);
  const [copiado, setCopiado] = useState<boolean | null>(null);

  if (!ehGestor) return <Vazio titulo="Só para dono e gerente" texto="Peça o link de agendamento a quem cuida da barbearia." />;
  if (casa.erro) return <Aviso tipo="erro" onTentar={casa.recarregar}>{casa.erro}</Aviso>;
  if (!casa.dados) return <ListraPoste andando rotulo="Carregando o link" />;

  // O link do exemplo não abre para ninguém: mostrar levaria a uma página de erro.
  if (exemplo.dados) return <Vazio titulo="O link é da sua barbearia" texto="Você está na barbearia de exemplo, que não recebe agendamento de verdade. Troque para a sua em Mais, Trocar de barbearia, e o link aparece aqui." />;

  const { nome, slug } = casa.dados;
  const link = `${window.location.origin}/b/${slug}`;

  return (
    <div className="space-y-6">
      <style>{IMPRESSAO}</style>
      {createPortal(
        <div className="folha-qr flex-col items-center gap-8 text-center">
          <p className="break-words font-placa text-numero font-semibold">{nome}</p>
          <p className="font-placa text-titulo font-semibold">Marque seu horário pelo celular</p>
          <Qr texto={link} rotulo={`QR code de ${link}`} grande />
          <p className="text-titulo">Abra a câmera e aponte para o quadrado</p>
          <p className="break-all text-corpo">{link}</p>
        </div>,
        document.body,
      )}
      <section>
        <h2 className="font-placa text-titulo font-semibold">O cliente marca sozinho</h2>
        <p className="mt-1 text-aco-forte">Coloque o link na bio do Instagram e mande para os clientes.</p>
        <p className="mt-4 break-all rounded border border-linha bg-branco p-4 font-semibold">{link}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <Botao onClick={async () => setCopiado(await copiar(link))}>{copiado ? 'Link copiado' : 'Copiar link'}</Botao>
          <Botao variante="secundario" href={`https://wa.me/?text=${encodeURIComponent(`Marque seu horário na ${nome}: ${link}`)}`}>
            Enviar no WhatsApp
          </Botao>
          <Botao variante="secundario" href={link}>Abrir a página</Botao>
        </div>
        {copiado === false && <p className="mt-2 text-apoio">Não deu para copiar. Segure o link acima e copie.</p>}
      </section>

      <section className="border-t border-linha pt-4">
        <div className="flex flex-col items-center gap-4 rounded border border-linha bg-branco p-4 text-center">
          <p className="break-words font-placa text-titulo font-semibold">{nome}</p>
          <p>Aponte a câmera e marque seu horário</p>
          <Qr texto={link} rotulo={`QR code de ${link}`} />
          <p className="break-all text-apoio">{link}</p>
        </div>
        <Botao largo variante="secundario" className="mt-2" onClick={() => window.print()}>Imprimir a folha com o QR code</Botao>
        <p className="mt-2 text-apoio text-aco-forte">Sai uma folha A4 para o balcão ou a vitrine. Para guardar em PDF, escolha "Salvar como PDF" na janela de impressão.</p>
      </section>
    </div>
  );
}
