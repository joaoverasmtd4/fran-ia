import { Aviso, Vazio } from '../componentes/kit';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import Atendente from './whatsapp/Atendente';
import Conexoes from './whatsapp/Conexoes';

export default function WhatsApp() {
  const { barbeariaId, papel, ehGestor } = useUnidadeAtual();

  if (!barbeariaId || !papel) return <Carregando texto="Carregando o WhatsApp…" />;
  if (!ehGestor) {
    return <Vazio titulo="Só o dono ou o gerente mexem no WhatsApp" texto="Peça a um deles para conectar o número." />;
  }
  return (
    <div key={barbeariaId} className="flex flex-col gap-8">
      <Aviso>A Fran responde os clientes pelo número conectado aqui. O aparelho continua funcionando normalmente.</Aviso>
      <Conexoes barbeariaId={barbeariaId} />
      <Atendente barbeariaId={barbeariaId} />
    </div>
  );
}
