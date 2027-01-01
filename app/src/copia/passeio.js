// Passeio: várias telas lado a lado, em tamanho de celular, com conferência automática.
// /passeio?rotas=/,/clientes&l=380&a=900  (sem rotas: todas)
const q = new URLSearchParams(location.search);
const L = Number(q.get('l') ?? 374), A = Number(q.get('a') ?? 900), Z = Number(q.get('z') ?? 1);
const um = async (s) => (await window.copiaSql(s))[0]?.v;
const [cliente, comanda, slug] = [await um('select id v from clientes order by nome limit 1'), await um("select id v from comandas where status='aberta' limit 1") ?? await um('select id v from comandas limit 1'), await um('select slug v from barbearias order by criado_em limit 1')];
const TODAS = ['/', '/clientes', `/clientes/${cliente}`, '/comandas', `/comandas/${comanda}`, '/caixa', '/mais', '/mais/meu-dia', '/mais/equipe', '/mais/servicos', '/mais/produtos', '/mais/horarios', '/mais/financeiro', '/mais/comissoes', '/mais/metas', '/mais/promocoes', '/mais/mentor', '/mais/whatsapp', '/mais/conversas', '/mais/tapa-furo', '/mais/clube', '/mais/fila', '/mais/link', `/b/${slug}`];
// rota~passo~passo: clica no que tem o texto do passo; campo=valor escreve; ^texto rola até ele
const pedidas = q.get('rotas')?.split(',').map((r) => r.split('~'));
const passos = pedidas?.map((p) => p.slice(1)) ?? [];
const rotas = pedidas?.map((p) => p[0]).map((r) => r.replace(':cliente', cliente).replace(':comanda', comanda).replace(':slug', slug)) ?? TODAS;
document.body.style.cssText = 'margin:0;background:#888';
const raiz = document.getElementById('root');
raiz.innerHTML = `<div aria-hidden="true" style="display:flex;flex-wrap:wrap;gap:4px">${rotas.map((r) => `<figure style="margin:0;width:${L * Z}px"><figcaption style="font:12px system-ui;color:#fff;height:16px;overflow:hidden">${r.replace(/[0-9a-f-]{36}/, ':id')}</figcaption><div style="width:${L * Z}px;height:${A * Z}px;overflow:hidden"><iframe src="${r}" style="width:${L}px;height:${A}px;border:0;background:#fff;transform:scale(${Z});transform-origin:0 0"></iframe></div></figure>`).join('')}</div><pre id="conferencia" style="background:#fff;margin:4px;padding:8px;font:12px monospace;white-space:pre-wrap"></pre>`;

// conferência: o que passa da largura, alvo pequeno de toque, texto cortado, volta e erro
function conferir(f) {
  const d = f.contentDocument, w = f.contentWindow, r = [];
  if (!d?.querySelector('h1,main')) return ['não abriu: ' + (d?.body?.innerText ?? '').slice(0, 80)];
  if (d.documentElement.scrollWidth > L + 1) r.push(`passa da largura: ${d.documentElement.scrollWidth}`);
  const nome = (e) => `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') ?? e.innerText ?? '').trim().slice(0, 30)}"`;
  for (const e of d.querySelectorAll('a,button,input,select,[role=button]')) {
    const b = e.getBoundingClientRect(); if (!b.width || w.getComputedStyle(e).visibility === 'hidden' || e.type === 'hidden') continue;
    if ((b.height < 40 || b.width < 32) && !/radio|checkbox/.test(e.type ?? '')) r.push(`toque pequeno ${Math.round(b.width)}x${Math.round(b.height)}: ${nome(e)}`);
  }
  const erros = [...d.querySelectorAll('[role=alert]')].map((e) => e.innerText.trim()).filter(Boolean); if (erros.length) r.push('aviso: ' + erros.join(' | '));
  r.push(`altura ${d.documentElement.scrollHeight}, ${d.querySelectorAll('button,a').length} botões/links, volta: ${d.querySelector('header a, header button, a[href="/mais"]:not(nav a)') ? 'sim' : 'não'}`);
  return r;
}
window.conferirTudo = () => { document.getElementById('conferencia').textContent = [...document.querySelectorAll('iframe')].map((f, i) => `${rotas[i].replace(/[0-9a-f-]{36}/, ':id')}\n  ${[...new Set(conferir(f))].join('\n  ')}`).join('\n'); };
setTimeout(window.conferirTudo, Number(q.get('t') ?? 9000));

const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const simples = (t) => (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
async function andar(f, lista) {
  for (const passo of lista) {
    let feito = false;
    for (let n = 0; n < 60 && !feito; n++) {
      await dorme(250);
      const d = f.contentDocument, w = f.contentWindow; if (!d?.body) continue;
      if (passo.startsWith('^')) {
        const a = [...d.querySelectorAll('h1,h2,h3,p,span,button,legend,summary,label')].find((e) => simples(e.innerText).includes(simples(passo.slice(1))));
        if (a) { a.scrollIntoView({ block: 'start' }); feito = true; }
      } else if (passo.includes('=')) {
        const [campo, valor] = passo.split('=');
        const rot = [...d.querySelectorAll('label')].filter((e) => simples(e.innerText).includes(simples(campo))).pop();
        const e = rot?.control ?? rot?.parentElement?.querySelector('input,select,textarea');
        if (e) {
          const proto = e.tagName === 'SELECT' ? w.HTMLSelectElement : e.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : w.HTMLInputElement;
          Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, e.tagName === 'SELECT' ? [...e.options].find((o) => simples(o.text).includes(simples(valor)))?.value ?? valor : valor);
          e.dispatchEvent(new w.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); feito = true;
        }
      } else {
        const exato = passo.startsWith('!'), alvo = simples(passo.replace(/^!/, ''));
        const vis = [...d.querySelectorAll('button,a,label,summary,[role=button]')].filter((e) => !e.disabled && e.getBoundingClientRect().width && simples(e.innerText || e.getAttribute('aria-label')).includes(alvo) && (!exato || simples(e.innerText || e.getAttribute('aria-label')) === alvo));
        const dialogo = vis.filter((e) => e.closest('[role=dialog],dialog'));
        const folha = [...d.querySelectorAll('dialog[open],[role=dialog]')].some((e) => e.getBoundingClientRect().height > 0 && w.getComputedStyle(e).visibility !== 'hidden');
        const lista = folha ? dialogo : vis;
        const e = lista.find((x) => simples(x.innerText) === alvo) ?? lista[0];
        if (e) { e.click(); feito = true; }
      }
    }
    if (!feito) { f.closest('figure').querySelector('figcaption').textContent += ` PAROU EM: ${passo}`; return; }
  }
}
[...document.querySelectorAll('iframe')].forEach((f, i) => void andar(f, passos[i] ?? []));
