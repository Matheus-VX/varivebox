import React, { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Trash2 } from 'lucide-react';
import { hojeISO, ms, iso, somaDias } from './modelo.js';
import { Titulo, brl, brlK, dt, mesAno, num, tema } from './ui';

const ALVO = { todos: 'Todos os itens', rotor: 'Só rotores', pacote: 'Só pacotes' };
export default function Precos({ an, pedidos, reajustes, isDark, salvarReajuste, apagarReajuste }) {
  const t = tema(isDark);
  const linhas = [...an.linhas].filter(l => l.preco).sort((a, b) => b.gastoMes - a.gastoMes);
  const [sel, setSel] = useState(''); const l = an.porId[sel] || linhas[0];
  const [f, setF] = useState({ data: somaDias(hojeISO(), 30), pct: '', alvo: 'todos' });
  const [estado, setEstado] = useState('');
  const hist = useMemo(() => Object.fromEntries(an.linhas.map(x => [x.item.id, [...pedidos].sort((a, b) => a.data.localeCompare(b.data)).filter(p => p.itens?.[x.item.id]?.p).map(p => ({ t: ms(p.data), p: p.itens[x.item.id].p }))])), [an, pedidos]);
  const ano = (id) => { const h = hist[id], corte = ms(an.hoje) - 730 * 86400000, a = h.filter(x => x.t <= corte).pop(); return a ? (an.porId[id].preco / a.p - 1) * 100 : null; };
  const pct = num(f.pct), base = an.linhas.filter(x => f.alvo === 'todos' || x.item.tipo === f.alvo).reduce((s, x) => s + x.gastoMes, 0);
  const afet = an.abertos.filter(p => p.data >= f.data);
  const gravar = async () => {
    if (!confirm(`Registrar reajuste de ${f.pct}% a partir de ${dt(f.data)} (${ALVO[f.alvo].toLowerCase()})?${afet.length ? `\n\n${afet.length} pedido(s) em aberto com data a partir desse dia terão o preço corrigido.` : ''}`)) return;
    setEstado('salvando'); try { await salvarReajuste({ data: f.data, pct, alvo: f.alvo }, afet); setF({ ...f, pct: '' }); setEstado(''); } catch (e) { console.error(e); setEstado('erro'); }
  };
  const fmtPct = (v) => v == null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  return (
    <div className="space-y-4">
      <section className={`${t.card} p-4`}>
        <Titulo sub="A = itens que somam 80% do gasto; B = os próximos 15%; C = o resto. Comece a negociação e a contagem pelos A.">Onde está o dinheiro (curva ABC)</Titulo>
        <div className="overflow-x-auto custom-scrollbar"><table className="w-full text-sm"><thead><tr className="text-xs">{['Item', 'Curva', 'Gasto por mês', '% do gasto', 'Preço atual', 'Em 2 anos', 'Desde o 1º pedido'].map((h, i) => <th key={h} className={`py-2 px-2 whitespace-nowrap ${i > 1 ? 'text-right' : 'text-left'}`}><span className={t.fraco}>{h}</span></th>)}</tr></thead>
          <tbody>{linhas.map(x => { const h = hist[x.item.id]; return <tr key={x.item.id} data-item={x.item.id} onClick={() => setSel(x.item.id)} className={`border-t cursor-pointer ${t.linha} ${l?.item.id === x.item.id ? t.suave : ''}`}><td className="py-2 px-2 whitespace-nowrap">{x.item.curto}</td><td className="px-2 font-black">{x.abc}</td><td className="px-2 text-right whitespace-nowrap">{x.d ? brlK(x.gastoMes) : '—'}</td>
            <td className="px-2 text-right">{fmtPct(x.parte * 100).replace('+', '')}</td><td className="px-2 text-right whitespace-nowrap">{brl(x.preco)}</td><td className="px-2 text-right">{fmtPct(ano(x.item.id))}</td><td className="px-2 text-right">{fmtPct((x.preco / h[0].p - 1) * 100)}</td></tr>; })}</tbody></table></div>
      </section>
      <div className="grid lg:grid-cols-2 gap-4">
        {l && <section className={`${t.card} p-4`}><Titulo sub="Preço por peça em cada pedido." acao={<select aria-label="Item do preço" value={l.item.id} onChange={e => setSel(e.target.value)} className="theme-select border-2 rounded-lg px-2 py-2 text-sm">{linhas.map(x => <option key={x.item.id} value={x.item.id}>{x.item.curto}</option>)}</select>}>Evolução do preço</Titulo>
          <div className="h-60"><ResponsiveContainer width="100%" height="100%"><LineChart data={hist[l.item.id]} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={t.grade} />
            <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={v => mesAno(iso(v))} tick={{ fontSize: 11, fill: t.eixo }} axisLine={{ stroke: t.grade }} tickLine={false} /><YAxis width={56} domain={[0, 'auto']} tickFormatter={v => `R$ ${v}`} tick={{ fontSize: 11, fill: t.eixo }} axisLine={false} tickLine={false} />
            <Tooltip content={({ active, payload }) => active && payload?.length ? <div className={`px-3 py-2 rounded-lg border text-xs ${t.card}`}><b>{brl(payload[0].payload.p)}</b><br />{dt(iso(payload[0].payload.t))}</div> : null} />
            <Line dataKey="p" type="stepAfter" stroke={t.serie} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} /></LineChart></ResponsiveContainer></div></section>}
        <section className={`${t.card} p-4`}><Titulo sub="Quando a SOMA avisar um aumento, registre aqui. Os pedidos a partir da data já saem com o preço novo.">Reajuste avisado</Titulo>
          <div className="flex flex-wrap gap-3 items-end">
            <label className={`text-xs ${t.fraco}`}>A partir de<input type="date" value={f.data} onChange={e => setF({ ...f, data: e.target.value })} className={`${t.campo} block px-3 py-2 text-sm mt-1`} /></label>
            <label className={`text-xs ${t.fraco}`}>Aumento (%)<input inputMode="decimal" value={f.pct} placeholder="Ex.: 5" onChange={e => setF({ ...f, pct: e.target.value.replace(/[^\d.,-]/g, '') })} className={`${t.campo} block w-24 px-3 py-2 text-sm mt-1`} /></label>
            <label className={`text-xs ${t.fraco}`}>Vale para<select value={f.alvo} onChange={e => setF({ ...f, alvo: e.target.value })} className="theme-select border-2 rounded-lg block px-3 py-2 text-sm mt-1">{Object.entries(ALVO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <button className={t.botao} disabled={!pct || !f.data || Math.abs(pct) > 100 || estado === 'salvando'} onClick={gravar}>Registrar</button></div>
          {pct !== 0 && <p className="text-sm mt-3">No ritmo atual, muda o gasto em <b>{brl(base * pct / 100)}</b> por mês (<b>{brlK(Math.abs(base * pct / 100 * 12))}</b> por ano).</p>}
          {estado === 'erro' && <p role="alert" className="text-xs text-red-500 mt-2">Não consegui gravar. Tente de novo.</p>}
          <ul className="mt-4">{[...reajustes].sort((a, b) => b.data.localeCompare(a.data)).map(r => <li key={r.id} className={`flex items-center gap-2 py-2 border-t text-sm ${t.linha}`}><span className="flex-1">{fmtPct(r.pct)} · {ALVO[r.alvo]} · {dt(r.data)}</span><button aria-label="Apagar reajuste" onClick={() => confirm('Apagar este reajuste? Pedidos que já tiveram o preço corrigido não voltam sozinhos.') && apagarReajuste(r)} className="p-2 text-slate-400 hover:text-red-500"><Trash2 size={14} /></button></li>)}</ul>
        </section>
      </div>
    </div>
  );
}
