// Cursor de quem está na mesma aba. A posição vai presa ao ITEM (linha do produto + coluna do mês/lote), não
// ao pixel: funciona com telas de tamanhos diferentes, com rolagem diferente e com outro filtro ligado.
import React, { useEffect, useRef, useState } from 'react';

const RAIZ = '#scrollable-content';
const INTERVALO = 120;      // no máximo ~8 envios por segundo, e só com alguém na mesma tela
const APAGA_EM = 8000, SOME_EM = 60000;

const indice = (el) => Array.prototype.indexOf.call(el.parentNode.children, el);
function ancorar(alvo, x, y) {
  const raiz = document.querySelector(RAIZ);
  if (!raiz || !(alvo instanceof Element) || !raiz.contains(alvo)) return null;
  const linha = alvo.closest('[data-item]');
  const base = linha || raiz;
  const col = alvo.closest('[data-col]');
  let el = alvo.closest('td,th,button,select,label') || alvo;
  const a = { i: linha?.dataset.item || '' };
  if (col && base.contains(col)) { el = col; a.c = col.dataset.col; a.h = col.tagName === 'TH' ? indice(col.closest('tr')) : -1; }
  else {
    if (!base.contains(el)) el = alvo;
    const p = [];
    for (let n = el; n !== base; n = n.parentNode) p.unshift(indice(n));
    a.p = p.join('.');
  }
  const r = el.getBoundingClientRect();
  a.x = Math.round((x - r.left) / (r.width || 1) * 1000) / 1000;
  a.y = Math.round((y - r.top) / (r.height || 1) * 1000) / 1000;
  return a;
}
function localizar(a) {
  const raiz = document.querySelector(RAIZ);
  if (!raiz) return null;
  const base = a.i ? raiz.querySelector(`[data-item="${CSS.escape(a.i)}"]`) : raiz;
  if (!base) return null;
  let el = base;
  if (a.c) {
    const achados = [...base.querySelectorAll(`[data-col="${CSS.escape(a.c)}"]`)];
    el = a.h >= 0 ? achados.find(e => e.tagName === 'TH' && indice(e.closest('tr')) === a.h) : achados[0];
  } else if (a.p) for (const n of a.p.split('.')) { el = el?.children[+n]; }
  if (!el) return null;
  const r = el.getBoundingClientRect(), q = raiz.getBoundingClientRect();
  const x = r.left + a.x * r.width, y = r.top + a.y * r.height;
  // Fora da parte visível (rolou a tabela): não mostra, para não flutuar sobre o menu.
  let v = el.parentElement;
  for (; v && v !== raiz.parentElement; v = v.parentElement) {
    const o = getComputedStyle(v);
    if (/(auto|scroll|hidden)/.test(o.overflowX + o.overflowY)) { const b = v.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) return null; }
  }
  return x < q.left || x > q.right || y < q.top || y > q.bottom ? null : { x, y };
}

export default function Cursores({ transporte, tela, eu, acompanhado, visivel }) {
  const [lista, setLista] = useState({});
  const refs = useRef({}), dados = useRef({}), vistos = useRef({});

  // Enviar o meu
  useEffect(() => {
    if (!transporte || !acompanhado) return;
    let ultimo = 0, pend = null, ev = null;
    const enviar = () => {
      pend = null; ultimo = Date.now();
      const a = ancorar(ev.target, ev.x, ev.y);
      if (!a) return;
      const f = document.activeElement;
      const digitando = f?.tagName === 'INPUT' && document.querySelector(RAIZ)?.contains(f);
      transporte.cursor(tela, { uid: eu.uid, nome: eu.nome, cor: eu.cor, d: digitando ? 1 : 0, ...a, n: ultimo });
    };
    const mover = (e) => { ev = { target: e.target, x: e.clientX, y: e.clientY }; if (!pend) pend = setTimeout(enviar, Math.max(0, INTERVALO - (Date.now() - ultimo))); };
    window.addEventListener('pointermove', mover, { passive: true });
    window.addEventListener('pointerdown', mover, { passive: true });
    return () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerdown', mover); clearTimeout(pend); transporte.cursor(tela, null); };
  }, [transporte, acompanhado, tela, eu.uid, eu.nome, eu.cor]);

  // Receber os dos outros
  useEffect(() => {
    if (!transporte || !acompanhado || !visivel) { setLista({}); return; }
    const parar = transporte.ouvirCursores(tela, (c) => {
      const agora = Date.now();
      Object.entries(c).forEach(([s, d]) => { if (vistos.current[s]?.n !== d.n) vistos.current[s] = { n: d.n, em: agora }; });
      dados.current = c;
      setLista(l => { const k = Object.entries(c).map(([s, d]) => s + d.nome + d.cor + d.d).join(); return l.k === k ? l : { k, c }; });
    });
    return () => { parar(); dados.current = {}; setLista({}); };
  }, [transporte, acompanhado, tela, visivel]);

  // Reposicionar (acompanha rolagem e movimento suave); só roda com alguém na tela
  const quantos = Object.keys(lista.c || {}).length;
  useEffect(() => {
    if (!quantos) return;
    let raf, pos = {}, antes = performance.now();
    const passo = (t) => {
      const k = 1 - Math.exp(-Math.max(0, t - antes) / 70); antes = t;
      Object.entries(dados.current).forEach(([s, d]) => {
        const el = refs.current[s];
        if (!el) return;
        const parado = Date.now() - (vistos.current[s]?.em || 0);
        const p = parado > SOME_EM ? null : localizar(d);
        if (!p) { el.style.opacity = 0; delete pos[s]; return; }
        const q = pos[s] || p;
        pos[s] = { x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k };
        el.style.transform = `translate(${pos[s].x}px, ${pos[s].y}px)`;
        el.style.opacity = parado > APAGA_EM ? 0.35 : 0.9;
      });
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [quantos]);

  return (
    <div className="fixed inset-0 pointer-events-none z-[45] overflow-hidden" aria-hidden="true">
      {Object.entries(lista.c || {}).map(([s, d]) => (
        <div key={s} data-cursor={d.nome} ref={el => { if (el) refs.current[s] = el; else delete refs.current[s]; }} className="absolute left-0 top-0 transition-opacity duration-300" style={{ opacity: 0 }}>
          <svg width="14" height="18" viewBox="0 0 14 18"><path d="M1 1l12 9-5.5 1L5 16.5z" fill={d.cor} stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" /></svg>
          <div className="absolute left-3 top-3.5 px-1.5 py-px rounded-md text-[9px] leading-[13px] font-bold text-white whitespace-nowrap" style={{ background: d.cor }}>{d.nome}{d.d ? ' · digitando' : ''}</div>
        </div>
      ))}
    </div>
  );
}
