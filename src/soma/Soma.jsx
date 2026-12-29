// Módulo SOMA (rotores e pacotes de lâminas). Grava só em artifacts/compras-soma.
import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, House, LayoutDashboard, Lock, Moon, Settings, ShoppingCart, Sun, TrendingUp } from 'lucide-react';
import logo from '../assets/logos/soma.svg';
import { db, deleteDoc, onSnapshot, setDoc, updateDoc, writeBatch } from '../db';
import { MODULOS_ACESSO, colDe, docDe, registrar } from '../acessos';
import { analisar, totalPedido } from './modelo.js';
import { brl, dt, tema } from './ui';
import Painel from './Painel';
import Contagem from './Contagem';
import Pedidos from './Pedidos';
import Precos from './Precos';
import Ajustes from './Ajustes';

const COLS = ['itens', 'pedidos', 'contagens', 'reajustes', 'config'];
const ICO = { painel: LayoutDashboard, contagem: ClipboardList, pedidos: ShoppingCart, precos: TrendingUp, ajustes: Settings };
const D = (c, id) => docDe('soma', c, id);

export default function Soma({ isDark, onTema, menu, eu, pode, aba, irAba, onVoltar }) {
  const t = tema(isDark);
  const [d, setD] = useState({}), [erro, setErro] = useState(''), [editando, setEditando] = useState(null);
  useEffect(() => { const p = COLS.map(c => onSnapshot(colDe('soma', c), s => setD(o => ({ ...o, [c]: s.docs.map(x => ({ ...x.data(), id: x.id })) })), e => { console.error(e); setErro('Não consegui ler os dados da SOMA no banco.'); })); return () => p.forEach(f => f()); }, []);
  const pronto = COLS.every(c => d[c]);
  const an = useMemo(() => pronto ? analisar({ ...d, config: d.config.find(c => c.id === 'geral') }) : null, [d, pronto]);
  const anSem = useMemo(() => pronto ? analisar({ ...d, config: d.config.find(c => c.id === 'geral'), contarCaminho: false }) : null, [d, pronto]);
  useEffect(() => { document.getElementById('scrollable-content')?.scrollTo({ top: 0 }); }, [aba, editando]);
  const abas = MODULOS_ACESSO.find(m => m.id === 'soma').abas;
  const ir = (a) => { setEditando(null); irAba(a); };

  const sem = (p) => { const r = { ...p }; delete r.id; delete r.novo; return r; };
  const salvarPedido = async (p, acao) => { await setDoc(D('pedidos', p.id), sem(p)); registrar('soma', acao, `${dt(p.data)} · ${brl(totalPedido(p))}`); };
  const apagarPedido = async (p) => { await deleteDoc(D('pedidos', p.id)); registrar('soma', 'Apagou pedido', `${dt(p.data)} · ${brl(totalPedido(p))}`); };
  const salvarContagem = async (data, itens) => {
    const id = `cont-${data}`, antes = d.contagens.find(c => c.data === data);
    await setDoc(D('contagens', antes?.id || id), { data, itens: { ...(antes?.itens || {}), ...itens }, por: eu.nome });
    registrar('soma', antes ? 'Corrigiu contagem' : 'Lançou contagem', `${dt(data)} · ${Object.keys(itens).length} itens`);
  };
  const apagarContagem = async (c) => { await deleteDoc(D('contagens', c.id)); registrar('soma', 'Apagou contagem', dt(c.data)); };
  const salvarReajuste = async (r, abertos) => {
    const b = writeBatch(db); b.set(D('reajustes', `reaj-${Date.now()}`), r);
    const alvo = new Set(d.itens.filter(i => r.alvo === 'todos' || i.tipo === r.alvo).map(i => i.id));
    abertos.forEach(p => b.update(D('pedidos', p.id), { itens: Object.fromEntries(Object.entries(p.itens).map(([id, x]) => [id, alvo.has(id) && x.p ? { ...x, p: Math.round(x.p * (1 + r.pct / 100) * 100) / 100 } : x])) }));
    await b.commit(); registrar('soma', 'Registrou reajuste', `${r.pct}% a partir de ${dt(r.data)}`);
  };
  const apagarReajuste = async (r) => { await deleteDoc(D('reajustes', r.id)); registrar('soma', 'Apagou reajuste', `${r.pct}% · ${dt(r.data)}`); };
  const salvarConfig = async (c) => { await setDoc(D('config', 'geral'), c); registrar('soma', 'Mudou regras da compra', `prazo ${c.prazo}, intervalo ${c.intervalo}, segurança ${c.seguranca}`); };
  const salvarItem = async (i, m) => { await updateDoc(D('itens', i.id), m); registrar('soma', 'Alterou item', `${i.curto}: ${Object.entries(m).map(([k, v]) => k === 'lote' ? `caixa com ${v}` : v ? 'em uso' : 'fora de uso').join(', ')}`); };
  const areas = { importacao: pode('importacao'), soma: true };

  const Item = ({ a, lado }) => { const Ic = ICO[a.id], on = aba === a.id; return <button onClick={() => ir(a.id)} aria-current={on ? 'page' : undefined} className={lado ? `w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-left ${on ? 'bg-white text-[#1F1D57]' : 'text-indigo-100 hover:bg-white/10'}` : `flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm whitespace-nowrap ${on ? 'bg-[#312E81] text-white' : t.fraco}`}><Ic size={lado ? 19 : 16} /><span className="flex-1">{a.nome}</span>{!pode('soma', a.id) && <Lock size={13} />}</button>; };
  return (<>
    <aside className="hidden md:flex w-56 shrink-0 flex-col p-4 gap-1" style={{ background: '#1F1D57' }}>
      <img src={logo} alt="SOMA" className="h-16 object-contain self-center my-3" />
      <button onClick={onVoltar} className="w-full flex items-center gap-3 px-3 py-3 mb-2 rounded-xl text-sm text-indigo-100 hover:bg-white/10 border border-white/20"><House size={19} /> Início · Compras</button>
      <nav className="space-y-1">{abas.map(a => <Item key={a.id} a={a} lado />)}</nav>
    </aside>
    <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
      <header className={`px-4 md:px-6 h-16 shrink-0 flex items-center gap-3 border-b z-20 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <button onClick={onVoltar} aria-label="Início" className={`md:hidden p-2 rounded-lg ${t.suave}`}><House size={18} /></button>
        <p className="flex-1 text-lg font-black truncate"><span className="md:hidden">SOMA</span><span className="hidden md:inline">{abas.find(a => a.id === aba)?.nome}</span></p>
        <button onClick={onTema} aria-label="Tema claro ou escuro" className={`p-2 rounded-full ${t.suave}`}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>{menu}
      </header>
      <nav className={`md:hidden flex gap-1 px-3 py-2 overflow-x-auto border-b shrink-0 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>{abas.map(a => <Item key={a.id} a={a} />)}</nav>
      <div id="scrollable-content" className={`relative flex-1 overflow-y-auto p-3 md:p-5 pb-20 ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
        <div className="max-w-6xl mx-auto">
          {erro ? <p role="alert" className={`${t.card} p-5 text-sm text-red-500`}>{erro}</p> : !an ? <p className={`text-sm ${t.fraco}`}>Carregando...</p> : (<>
            {aba === 'painel' && <Painel anCom={an} anSem={anSem} pedidos={d.pedidos} isDark={isDark} ir={ir} novoPedido={() => { if (pode('soma', 'pedidos')) setEditando({ novo: true }); irAba('pedidos'); }} />}
            {aba === 'contagem' && <Contagem an={an} contagens={d.contagens} pedidos={d.pedidos} isDark={isDark} salvar={salvarContagem} apagar={apagarContagem} />}
            {aba === 'pedidos' && <Pedidos an={an} pedidos={d.pedidos} reajustes={d.reajustes} isDark={isDark} salvar={salvarPedido} apagar={apagarPedido} editando={editando} setEditando={setEditando} />}
            {aba === 'precos' && <Precos an={an} pedidos={d.pedidos} reajustes={d.reajustes} isDark={isDark} salvarReajuste={salvarReajuste} apagarReajuste={apagarReajuste} />}
            {aba === 'ajustes' && <Ajustes an={an} isDark={isDark} salvarConfig={salvarConfig} salvarItem={salvarItem} areas={areas} />}
          </>)}
        </div>
      </div>
    </main>
  </>);
}
