import { useState } from 'react';
import { Aviso, Botao, ListraPoste, Vazio } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { buscarBarbearia } from '../lib/dados';
import { useConsulta } from '../lib/dados/util';
import Qr from './publico/Qr';
import { copiar } from './publico/util';

// na impressão sai só a plaquinha com o QR code
const IMPRESSAO = `@media print {
  body * { visibility: hidden; }
  #placa-qr, #placa-qr * { visibility: visible; color: #000 !important; }
  #placa-qr { position: absolute; left: 0; top: 0; width: 100%; border: 0; }
  #placa-qr svg { max-width: 12cm; }
}`;

export default function LinkPublico() {
  const { atual, ehGestor } = useBarbearia();
  const id = atual?.barbearia_id ?? null;
  const casa = useConsulta(ehGestor && id ? () => buscarBarbearia(id) : null, [id, ehGestor]);
  const [copiado, setCopiado] = useState<boolean | null>(null);

  if (!ehGestor) return <Vazio titulo="Só para dono e gerente" texto="Peça o link de agendamento a quem cuida da barbearia." />;
  if (casa.erro) return <Aviso tipo="erro" onTentar={casa.recarregar}>{casa.erro}</Aviso>;
  if (!casa.dados) return <ListraPoste andando rotulo="Carregando o link" />;

  const { nome, slug } = casa.dados;
  const link = `${window.location.origin}/b/${slug}`;

  return (
    <div className="space-y-5">
      <style>{IMPRESSAO}</style>
      <section>
        <h2 className="font-placa text-titulo font-semibold">O cliente marca sozinho</h2>
        <p className="mt-1 text-aco-forte">Coloque o link na bio do Instagram e mande para os clientes.</p>
        <p className="mt-3 break-all rounded border border-linha bg-branco p-3 font-semibold">{link}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <Botao onClick={async () => setCopiado(await copiar(link))}>{copiado ? 'Link copiado' : 'Copiar link'}</Botao>
          <Botao variante="secundario" href={`https://wa.me/?text=${encodeURIComponent(`Marque seu horário na ${nome}: ${link}`)}`}>
            Enviar no WhatsApp
          </Botao>
          <Botao variante="secundario" href={link}>Abrir a página</Botao>
        </div>
        {copiado === false && <p className="mt-2 text-apoio">Não deu para copiar. Segure o link acima e copie.</p>}
      </section>

      <section className="border-t border-linha pt-5">
        <div id="placa-qr" className="flex flex-col items-center gap-3 rounded border border-linha bg-branco p-4 text-center">
          <p className="break-words font-placa text-titulo font-semibold">{nome}</p>
          <p>Aponte a câmera e marque seu horário</p>
          <Qr texto={link} rotulo={`QR code de ${link}`} />
          <p className="break-all text-apoio">{link}</p>
        </div>
        <Botao largo variante="secundario" className="mt-2" onClick={() => window.print()}>Imprimir o QR code</Botao>
      </section>
    </div>
  );
}
