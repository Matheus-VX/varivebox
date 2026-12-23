import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Layers, MinusCircle } from 'lucide-react';

export const n0 = (v) => Math.round(v || 0).toLocaleString('pt-BR');
export const n1 = (v) => (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const brl = (v) => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const brlK = (v) => v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`;
export const dt = (s) => s ? s.split('-').reverse().join('/') : '—';
export const dtc = (s) => s ? `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—';
const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const mesAno = (s) => s ? `${M[+s.slice(5, 7) - 1]}/${s.slice(2, 4)}` : '—';
export const num = (t) => { const v = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return isNaN(v) ? 0 : v; };

export const tema = (d) => ({
  card: `rounded-2xl border ${d ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`,
  fraco: d ? 'text-slate-400' : 'text-slate-500', linha: d ? 'border-slate-800' : 'border-slate-200', suave: d ? 'bg-slate-800' : 'bg-slate-100',
  campo: `theme-input border-2 rounded-lg outline-none focus:ring-2 focus:ring-indigo-400`,
  botao: 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm bg-[#312E81] hover:bg-[#3f3b9e] text-white disabled:opacity-40',
  botao2: `inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm border ${d ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-100'}`,
  serie: d ? '#8f97f5' : '#4338ca', grade: d ? '#1e293b' : '#e2e8f0', eixo: d ? '#94a3b8' : '#64748b'
});

export const STATUS = {
  falta: ['Vai faltar', AlertTriangle, 'bg-red-500/10', '#dc2626', '#f87171'], antecipar: ['Incluir no próximo', Clock, 'bg-orange-500/10', '#c2410c', '#fb923c'],
  ok: ['Em dia', CheckCircle2, 'bg-green-500/10', '#15803d', '#4ade80'], folga: ['Sobrando', Layers, 'bg-sky-500/10', '#0369a1', '#38bdf8'], parado: ['Sem giro', MinusCircle, 'bg-slate-500/10', '#64748b', '#94a3b8']
};
export function Selo({ s, isDark }) {
  const [t, Ic, bg, c, ce] = STATUS[s];
  return <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] whitespace-nowrap ${bg}`}><span style={{ color: isDark ? ce : c, display: 'inline-flex', gap: 4, alignItems: 'center' }}><Ic size={12} />{t}</span></span>;
}
export const Titulo = ({ children, sub, acao }) => (
  <div className="flex flex-wrap items-start gap-3 mb-3"><div className="flex-1 min-w-[180px]"><p className="text-base font-black">{children}</p>{sub && <p className="text-xs text-slate-500 mt-0.5 max-w-prose">{sub}</p>}</div>{acao}</div>
);
export const STATUS_PEDIDO = { programado: 'Programado', confirmado: 'Confirmado', recebido: 'Recebido' };
