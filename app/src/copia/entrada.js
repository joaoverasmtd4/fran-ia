// Entrada da cópia de teste (só neste ramo): liga o servidor de mentira e depois abre o app de verdade.
const raiz = document.getElementById('root');
const aviso = (t) => { raiz.innerHTML = `<p role="status" style="padding:24px;font:16px system-ui">${t}</p>`; };
aviso('Preparando a cópia de teste…');
import('./servidor.js')
  .then(({ ligar }) => ligar(aviso))
  .then(() => { raiz.innerHTML = ''; return location.pathname === '/passeio' ? import('./passeio.js') : location.pathname === '/conferir' ? import('./conferir.js') : location.pathname === '/leituras' ? import('./leituras.js') : import('../main.tsx'); })
  .catch((e) => { console.error(e); aviso(`A cópia não abriu: ${e?.message ?? e}`); });
