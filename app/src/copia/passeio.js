// Passeio: várias telas lado a lado, em tamanho de celular, com conferência automática.
// /passeio?rotas=/,/clientes&l=380&a=900  (sem rotas: todas)
const q = new URLSearchParams(location.search);
const L = Number(q.get('l') ?? 374), A = Number(q.get('a') ?? 900), Z = Number(q.get('z') ?? 1);
const um = async (s) => (await window.copiaSql(s))[0]?.v;
const [cliente, comanda, slug] = [await um('select id v from clientes order by nome limit 1'), await um("select id v from comandas where status='aberta' limit 1") ?? await um('select id v from comandas limit 1'), await um('select slug v from barbearias where exemplo limit 1')];
const TODAS = ['/', '/clientes', `/clientes/${cliente}`, '/comandas', `/comandas/${comanda}`, '/caixa', '/mais', '/mais/meu-dia', '/mais/equipe', '/mais/servicos', '/mais/produtos', '/mais/horarios', '/mais/financeiro', '/mais/comissoes', '/mais/metas', '/mais/promocoes', '/mais/mentor', '/mais/whatsapp', '/mais/conversas', '/mais/tapa-furo', '/mais/clube', '/mais/fila', '/mais/link', `/b/${slug}`];
const rotas = q.get('rotas')?.split(',').map((r) => r.replace(':cliente', cliente).replace(':comanda', comanda).replace(':slug', slug)) ?? TODAS;
document.body.style.cssText = 'margin:0;background:#888';
const raiz = document.getElementById('root');
raiz.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px">${rotas.map((r) => `<figure style="margin:0;width:${L * Z}px"><figcaption style="font:12px system-ui;color:#fff;height:16px;overflow:hidden">${r.replace(/[0-9a-f-]{36}/, ':id')}</figcaption><div style="width:${L * Z}px;height:${A * Z}px;overflow:hidden"><iframe src="${r}" style="width:${L}px;height:${A}px;border:0;background:#fff;transform:scale(${Z});transform-origin:0 0"></iframe></div></figure>`).join('')}</div><pre id="conferencia" style="background:#fff;margin:4px;padding:8px;font:12px monospace;white-space:pre-wrap"></pre>`;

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
