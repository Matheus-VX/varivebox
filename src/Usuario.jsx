// Perfil de quem está logado: avatar, pop-up de identificação, menu e quem está online.
import React, { useEffect, useRef, useState } from 'react';
import { Cog, Wrench, Zap, Factory, Ship, Truck, Package, Gauge, HardHat, Bolt, Forklift, Lock, LogOut, UserCog, MousePointer2, Check } from 'lucide-react';
import { nomeModulo, nomeAba } from './acessos';
import { PRESENCA_ATIVA } from './presenca';

const Svg = ({ size = 20, children }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const Motor = (p) => <Svg {...p}><rect x="5" y="7" width="12" height="10" rx="1.5" /><path d="M8 7v10M11 7v10M14 7v10M17 12h5M5 9.5H2.5v5H5M7 20h8M9 17v3M13 17v3M9 7V4h4v3" /></Svg>;
const Redutor = (p) => <Svg {...p}><path d="M5 4h14v11l-3 4H8l-3-4z" /><circle cx="12" cy="10.5" r="3.2" /><path d="M12 10.5h.01M2 8h3M19 8h3M4 21h16" /></Svg>;
const Parafuso = (p) => <Svg {...p}><path d="M7 3h10v5H7zM10 8v11l2 2 2-2V8M10 11.5l4-1.5M10 15l4-1.5M10 18.5l4-1.5" /></Svg>;

export const ICONES = {
  engrenagem: ['Engrenagem', Cog], motor: ['Motor', Motor], redutor: ['Redutor', Redutor], porca: ['Porca', Bolt],
  parafuso: ['Parafuso', Parafuso], chave: ['Chave', Wrench], energia: ['Energia', Zap], medidor: ['Medidor', Gauge],
  fabrica: ['Fábrica', Factory], capacete: ['Capacete', HardHat], empilhadeira: ['Empilhadeira', Forklift], caixa: ['Caixa', Package],
  caminhao: ['Caminhão', Truck], navio: ['Navio', Ship]
};
export const CORES = ['#f97316', '#dc2626', '#db2777', '#9333ea', '#4f46e5', '#2563eb', '#0891b2', '#0d9488', '#16a34a', '#a16207', '#57534e', '#334155'];

export function Avatar({ p, size = 32, online }) {
  const Ic = (ICONES[p?.icone] || ICONES.engrenagem)[1];
  return (
    <span className="relative inline-flex items-center justify-center rounded-full text-white shrink-0" style={{ width: size, height: size, background: p?.cor || '#64748b' }}>
      <Ic size={Math.round(size * 0.56)} />
      {online && <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white" />}
    </span>
  );
}

const Fundo = ({ children, onClose }) => (
  <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in" onMouseDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>{children}</div>
);
const caixa = (isDark) => isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900';

export function ModalPerfil({ eu, primeiro, isDark, onSalvar, onFechar }) {
  const [nome, setNome] = useState(primeiro ? '' : eu.nome);
  const [cor, setCor] = useState(primeiro ? CORES[0] : eu.cor);
  const [icone, setIcone] = useState(eu.icone);
  const [estado, setEstado] = useState('');
  const salvar = async (e) => {
    e.preventDefault();
    if (!nome.trim()) return;
    setEstado('salvando');
    try { await onSalvar({ nome: nome.trim(), cor, icone }); } catch (err) { console.error(err); setEstado('erro'); }
  };
  return (
    <Fundo onClose={primeiro ? undefined : onFechar}>
      <form onSubmit={salvar} role="dialog" aria-label="Seu perfil" className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border-2 shadow-2xl p-6 font-bold ${caixa(isDark)}`}>
        <div className="flex items-center gap-4 mb-5">
          <Avatar p={{ cor, icone }} size={56} />
          <div className="min-w-0">
            <p className="text-lg font-black">{primeiro ? 'Bem-vindo! Quem é você?' : 'Seu perfil'}</p>
            <p className="text-xs text-slate-500">É assim que a equipe vê você no sistema.</p>
          </div>
        </div>
        <label className="block text-xs text-slate-500 mb-1" htmlFor="perfil-nome">Seu nome</label>
        <input id="perfil-nome" autoFocus maxLength={24} value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Maria Souza" className="w-full px-4 py-3 rounded-xl border-2 outline-none theme-input focus:ring-2 focus:ring-orange-400" />
        <p className="text-xs text-slate-500 mt-4 mb-2">Sua cor</p>
        <div className="grid grid-cols-6 gap-2">
          {CORES.map(c => <button type="button" key={c} aria-label={`Cor ${c}`} aria-pressed={cor === c} onClick={() => setCor(c)} className="h-9 rounded-xl flex items-center justify-center text-white" style={{ background: c, outline: cor === c ? `3px solid ${c}` : 'none', outlineOffset: 2 }}>{cor === c && <Check size={16} />}</button>)}
        </div>
        <p className="text-xs text-slate-500 mt-4 mb-2">Seu ícone</p>
        <div className="grid grid-cols-7 gap-2">
          {Object.entries(ICONES).map(([id, [n, Ic]]) => <button type="button" key={id} title={n} aria-label={n} aria-pressed={icone === id} onClick={() => setIcone(id)} className={`h-11 rounded-xl border-2 flex items-center justify-center ${icone === id ? 'text-white border-transparent' : isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'}`} style={icone === id ? { background: cor } : undefined}><Ic size={20} /></button>)}
        </div>
        {estado === 'erro' && <p className="mt-4 text-xs text-red-500">Não consegui salvar. Confira a internet e tente de novo.</p>}
        <div className="flex gap-3 mt-6">
          <button type="button" onClick={onFechar} className="flex-1 py-3 rounded-xl text-sm text-slate-500 hover:bg-slate-500/10">{primeiro ? 'Agora não' : 'Cancelar'}</button>
          <button type="submit" disabled={!nome.trim() || estado === 'salvando'} className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-black disabled:opacity-40">{estado === 'salvando' ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Fundo>
  );
}

export function SemPermissao({ onde, isDark, onFechar }) {
  const ok = useRef(null);
  useEffect(() => { ok.current?.focus(); const k = (e) => e.key === 'Escape' && onFechar(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onFechar]);
  return (
    <Fundo onClose={onFechar}>
      <div role="alertdialog" aria-label="Sem permissão" className={`w-full max-w-xs rounded-3xl border-2 shadow-2xl p-6 text-center font-bold ${caixa(isDark)}`}>
        <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center"><Lock size={22} /></div>
        <p className="text-lg font-black">Sem permissão</p>
        <p className="mt-1 text-sm text-slate-500">Seu usuário não tem acesso a <b>{onde}</b>. Se precisar, peça a liberação ao Matheus.</p>
        <button ref={ok} onClick={onFechar} className="mt-5 w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-black">Entendi</button>
      </div>
    </Fundo>
  );
}

const onde = (tela) => { const [m, a] = (tela || '').split(':'); return a ? `${nomeModulo(m)} · ${nomeAba(m, a)}` : nomeModulo(m); };

export function MenuUsuario({ eu, dev, online, isDark, verCursores, onVerCursores, onPerfil, onDev, onSair }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e) => { if (!ref.current?.contains(e.target)) setAberto(false); };
    const esc = (e) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('pointerdown', fora); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);
  const outros = online.filter(o => o.uid !== eu.uid);
  const item = `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`;
  const ir = (f) => () => { setAberto(false); f(); };
  return (
    <div ref={ref} className="relative font-bold shrink-0">
      <button onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-label={`Usuário: ${eu.nome}`} className={`flex items-center gap-2 p-1 pr-2 rounded-full ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}>
        {outros.length > 0 && <span className="flex -space-x-2 mr-1">{outros.slice(0, 3).map(o => <span key={o.uid} title={`${o.nome} · ${onde(o.tela)}`} className={`rounded-full ring-2 ${isDark ? 'ring-slate-900' : 'ring-white'}`}><Avatar p={o} size={24} /></span>)}{outros.length > 3 && <span className="pl-3 text-[11px] self-center">+{outros.length - 3}</span>}</span>}
        <Avatar p={eu} size={30} online={PRESENCA_ATIVA} />
        <span className="hidden sm:inline text-xs max-w-[110px] truncate">{eu.nome}</span>
      </button>
      {aberto && (
        <div className={`absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-24px)] z-[70] rounded-2xl border-2 shadow-2xl p-2 ${caixa(isDark)}`}>
          {PRESENCA_ATIVA && <>
            <p className="px-3 pt-2 pb-1 text-xs text-slate-500">Online agora ({online.length})</p>
            <div className="max-h-52 overflow-y-auto">
              {online.map(o => <div key={o.uid} className="flex items-center gap-3 px-3 py-1.5"><Avatar p={o} size={28} online /><div className="min-w-0 leading-tight"><p className="text-sm truncate">{o.nome}{o.uid === eu.uid ? ' (você)' : ''}</p><p className="text-[11px] text-slate-500 truncate">{onde(o.tela)}</p></div></div>)}
            </div>
            <button onClick={() => onVerCursores(!verCursores)} role="switch" aria-checked={verCursores} className={item}><MousePointer2 size={16} /><span className="flex-1">Ver cursor dos outros</span><Chave ligado={verCursores} /></button>
            <hr className={`my-1 ${isDark ? 'border-slate-700' : 'border-slate-200'}`} />
          </>}
          <button onClick={ir(onPerfil)} className={item}><Avatar p={eu} size={18} /> Editar meu perfil</button>
          {dev && <button onClick={ir(onDev)} className={item}><UserCog size={18} /> Desenvolvedor</button>}
          <button onClick={ir(onSair)} className={`${item} text-red-500`}><LogOut size={18} /> Sair</button>
        </div>
      )}
    </div>
  );
}

export const Chave = ({ ligado }) => <span className={`inline-block w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${ligado ? 'bg-green-600' : 'bg-slate-400'}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${ligado ? 'translate-x-4' : ''}`} /></span>;
export { onde as textoTela };
