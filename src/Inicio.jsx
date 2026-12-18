// Página inicial do Sistema de Compras Varivelox: escolha do módulo (Importação, SOMA, Falcoa).
import React from 'react';
import { ArrowRight, ArrowLeft, Construction, LogOut, Sun, Moon, Ghost, Clock, Package, DollarSign } from 'lucide-react';
import logoSoma from './assets/logos/soma.svg';
import logoFalcoa from './assets/logos/falcoa_footer.png';
import Engrenagens from './Engrenagens';

const NavioIcon = ({ size = 40, className = '' }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2 16h16.2a2 2 0 0 0 1.8-1.2L22 10H2l-1 6z" /><path d="M5 10V6h4v4" /><path d="M11 10V6h4v4" /><path d="M17 10V5a1 1 0 0 0-1-1h-1" /><path d="M2 20h20" />
  </svg>
);

export const MODULOS = {
  importacao: { nome: 'Importação', sub: 'Compras da China · Wuma Drive' },
  soma: { nome: 'SOMA', sub: 'Fornecedor nacional' },
  falcoa: { nome: 'Falcoa', sub: 'Fundição de alumínio' }
};

function Cartao({ onClick, ativo, children, isDark }) {
  return (
    <button onClick={onClick} className={`group text-left rounded-3xl border-2 p-6 flex flex-col transition-all duration-200 h-full
      ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}
      ${ativo ? 'hover:border-orange-500 hover:-translate-y-1 hover:shadow-2xl shadow-lg' : 'opacity-90 hover:opacity-100 hover:border-slate-400'}`}>
      {children}
    </button>
  );
}

export default function Inicio({ isDark, user, onEntrar, onSair, onTema, resumo }) {
  const texto = isDark ? 'text-white' : 'text-slate-900';
  const fraco = isDark ? 'text-slate-400' : 'text-slate-500';
  return (
    <div className={`h-screen w-full overflow-y-auto ${isDark ? 'bg-slate-950' : 'bg-slate-100'}`}>
      <header className={`px-6 md:px-10 py-4 flex items-center justify-between border-b ${isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}>
        <div className="flex items-center gap-3">
          <div className="bg-orange-500 text-white font-black text-lg w-10 h-10 rounded-xl flex items-center justify-center italic">VX</div>
          <div>
            <p className={`font-black uppercase italic text-lg leading-none ${texto}`}>Sistema de Compras Varivelox</p>
            <p className={`text-[11px] font-bold uppercase tracking-wide ${fraco}`}>Grandes compras</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user?.email && <span className={`hidden md:inline text-xs font-bold ${fraco}`}>{user.email}</span>}
          <button onClick={onTema} title="Tema claro/escuro" className={`p-2 rounded-xl ${isDark ? 'bg-slate-800 text-yellow-300' : 'bg-slate-100 text-slate-700'}`}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button onClick={onSair} className="flex items-center gap-2 px-3 py-2 rounded-xl text-red-500 hover:bg-red-500/10 text-xs font-black uppercase"><LogOut size={16} /> Sair</button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 md:px-10 py-10">
        <h1 className={`text-2xl md:text-3xl font-black ${texto}`}>Onde vamos comprar hoje?</h1>
        <p className={`mt-1 mb-8 font-bold ${fraco}`}>Escolha o fornecedor para abrir o painel de compras.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* IMPORTAÇÃO */}
          <Cartao ativo isDark={isDark} onClick={() => onEntrar('importacao')}>
            <div className="h-24 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white mb-5">
              <NavioIcon size={56} />
            </div>
            <div className="flex items-center justify-between">
              <p className={`text-xl font-black uppercase ${texto}`}>Importação</p>
              <span className="text-[10px] font-black uppercase px-2 py-1 rounded-full bg-green-500/15 text-green-600">Ativo</span>
            </div>
            <p className={`text-xs font-bold mb-4 ${fraco}`}>{MODULOS.importacao.sub}</p>
            {resumo && (
              <div className={`grid grid-cols-2 gap-2 text-[11px] font-bold mb-4 ${fraco}`}>
                <span className="flex items-center gap-1.5"><Package size={13} className="text-blue-500" /> {resumo.pecas.toLocaleString('pt-BR')} peças</span>
                <span className="flex items-center gap-1.5"><Ghost size={13} className="text-purple-500" /> {resumo.lotesCaminho} lote(s) a caminho</span>
                <span className="flex items-center gap-1.5"><Clock size={13} className={resumo.atrasados ? 'text-red-500' : 'text-green-500'} /> {resumo.atrasados} p/ pedir já</span>
                <span className="flex items-center gap-1.5"><DollarSign size={13} className="text-green-600" /> {resumo.dolar ? resumo.dolar.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}</span>
              </div>
            )}
            <span className="mt-auto inline-flex items-center gap-2 text-sm font-black uppercase text-orange-500 group-hover:gap-3 transition-all">Entrar <ArrowRight size={16} /></span>
          </Cartao>

          {/* SOMA */}
          <Cartao isDark={isDark} onClick={() => onEntrar('soma')}>
            <div className="h-24 rounded-2xl flex items-center justify-center mb-5" style={{ background: '#1F1D57' }}>
              <img src={logoSoma} alt="SOMA" className="h-[72px] object-contain" />
            </div>
            <div className="flex items-center justify-between">
              <p className={`text-xl font-black uppercase ${texto}`}>SOMA</p>
              <span className="text-[10px] font-black uppercase px-2 py-1 rounded-full bg-yellow-400/20 text-yellow-600">Em desenvolvimento</span>
            </div>
            <p className={`text-xs font-bold mb-4 ${fraco}`}>{MODULOS.soma.sub}</p>
            <span className={`mt-auto inline-flex items-center gap-2 text-sm font-black uppercase ${fraco}`}>Em breve <Engrenagens size={26} cor={isDark ? '#94a3b8' : '#4b4b4d'} velocidade={6} /></span>
          </Cartao>

          {/* FALCOA */}
          <Cartao isDark={isDark} onClick={() => onEntrar('falcoa')}>
            <div className="h-24 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-5">
              <img src={logoFalcoa} alt="Falcoa" className="h-16 object-contain" />
            </div>
            <div className="flex items-center justify-between">
              <p className={`text-xl font-black uppercase ${texto}`}>Falcoa</p>
              <span className="text-[10px] font-black uppercase px-2 py-1 rounded-full bg-yellow-400/20 text-yellow-600">Em desenvolvimento</span>
            </div>
            <p className={`text-xs font-bold mb-4 ${fraco}`}>{MODULOS.falcoa.sub}</p>
            <span className={`mt-auto inline-flex items-center gap-2 text-sm font-black uppercase ${fraco}`}>Em breve <Engrenagens size={26} cor={isDark ? '#94a3b8' : '#4b4b4d'} velocidade={6} /></span>
          </Cartao>
        </div>
      </main>
    </div>
  );
}

export function EmDesenvolvimento({ modulo, isDark, onVoltar }) {
  const logo = modulo === 'soma' ? logoSoma : logoFalcoa;
  return (
    <div className={`min-h-screen w-full flex flex-col items-center justify-center p-6 text-center ${isDark ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900'}`}>
      <div className="rounded-3xl border border-slate-200 px-10 py-6 mb-8 shadow-sm" style={{ background: modulo === 'soma' ? '#1F1D57' : '#ffffff' }}><img src={logo} alt={MODULOS[modulo].nome} className="h-20 object-contain" /></div>
      <div className="mb-2"><Engrenagens size={110} cor={isDark ? '#cbd5e1' : '#4b4b4d'} /></div>
      <h1 className="text-3xl font-black uppercase italic">Compras {MODULOS[modulo].nome}</h1>
      <p className="mt-2 text-lg font-bold text-slate-500">Em desenvolvimento</p>
      <p className="mt-1 max-w-md text-sm font-bold text-slate-400">Este painel ainda está sendo construído. Por enquanto, as compras de importação já estão disponíveis.</p>
      <button onClick={onVoltar} className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black uppercase text-sm"><ArrowLeft size={16} /> Voltar ao início</button>
    </div>
  );
}
