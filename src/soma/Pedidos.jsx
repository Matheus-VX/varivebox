import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Minus, Plus, Printer, Sparkles, Trash2 } from 'lucide-react';
import { hojeISO, precoEm, sugerir, totalPedido, MES, somaDias, projetar } from './modelo.js';
import { STATUS_PEDIDO, Titulo, brl, brlK, dt, n0, n1, num, tema } from './ui';

const p2 = (v) => v == null ? '' : v.toFixed(2).replace('.', ',');
export default function Pedidos({ an, pedidos, reajustes, isDark, salvar, apagar, editando, setEditando }) {
  const t = tema(isDark);
  const [todos, setTodos] = useState(false);
  const ordem = useMemo(() => [...pedidos].sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id)), [pedidos]);
  if (editando) return <Editor key={editando.id || 'novo'} {...{ an, pedidos, reajustes, isDark, salvar, apagar }} pedido={editando} voltar={() => setEditando(null)} />;
  const vis = todos ? ordem : ordem.slice(0, 8);
  const receber = (p) => { const d = prompt('Que dia o pedido chegou? (dia/mês/ano)', dt(hojeISO())); if (!d) return; const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); const s = m && `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (!s || isNaN(Date.parse(s)) || s > hojeISO()) { alert('Data inválida. Use dia/mês/ano, até hoje.'); return; } salvar({ ...p, status: 'recebido', recebidoEm: s }, 'Recebeu pedido'); };
  return (
    <div className="space-y-4">
      <section className={`${t.card} p-4`}>
        <Titulo sub="Pode deixar vários programados. A previsão do estoque já conta com eles." acao={<button className={t.botao} onClick={() => setEditando({ novo: true })}><Plus size={16} /> Novo pedido</button>}>Pedidos em aberto</Titulo>
        {!an.abertos.length ? <p className={`text-sm ${t.fraco}`}>Nenhum pedido em aberto.</p> : an.abertos.map(p => (
          <div key={p.id} data-item={p.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 border-t ${t.linha}`}>
            <div className="flex-1 min-w-[180px]"><p className="text-sm font-black">{dt(p.data)} <span className={`font-bold text-xs ml-1 px-2 py-0.5 rounded-md ${t.suave}`}>{STATUS_PEDIDO[p.status]}</span></p><p className={`text-xs ${t.fraco}`}>{n0(Object.values(p.itens).reduce((s, i) => s + i.q, 0))} peças · {brl(totalPedido(p))} · chega por volta de {dt(p.previsao || somaDias(p.data, an.cfg.prazo))}</p></div>
            <div className="flex flex-wrap gap-2">
              {p.status === 'programado' && <button className={t.botao2} onClick={() => salvar({ ...p, status: 'confirmado' }, 'Confirmou pedido')}>Confirmar</button>}
              <button className={t.botao2} onClick={() => receber(p)}><Check size={16} /> Chegou</button>
              <button className={t.botao2} onClick={() => setEditando(p)}>Abrir</button></div>
          </div>))}
      </section>
      <section className={`${t.card} p-4`}>
        <Titulo sub="Do mais novo para o mais antigo, em peças. Clique na data para abrir o pedido." acao={ordem.length > 8 && <button className={t.botao2} onClick={() => setTodos(!todos)}>{todos ? 'Só os últimos 8' : `Ver todos (${ordem.length})`}</button>}>Histórico de compras</Titulo>
        <div className="overflow-x-auto custom-scrollbar"><table className="text-sm min-w-full">
          <thead><tr><th className={`text-left py-2 px-2 sticky left-0 ${isDark ? 'bg-slate-900' : 'bg-white'}`}><span className={`text-xs ${t.fraco}`}>Item</span></th>{vis.map(p => <th key={p.id} data-col={p.id} className="text-right px-3"><button onClick={() => setEditando(p)} className="underline decoration-dotted text-xs whitespace-nowrap">{dt(p.data)}</button>{p.status !== 'recebido' && <span className={`block text-[11px] ${t.fraco}`}>{STATUS_PEDIDO[p.status]}</span>}</th>)}<th className="text-right px-2 text-xs">Total comprado</th></tr></thead>
          <tbody>{an.linhas.map(l => <tr key={l.item.id} data-item={l.item.id} className={`border-t ${t.linha}`}><td className={`py-2 px-2 whitespace-nowrap sticky left-0 ${isDark ? 'bg-slate-900' : 'bg-white'}`}>{l.item.curto}</td>{vis.map(p => <td key={p.id} data-col={p.id} className="text-right px-3" title={p.itens?.[l.item.id]?.p ? brl(p.itens[l.item.id].p) + ' por peça' : ''}>{p.itens?.[l.item.id]?.q ? n0(p.itens[l.item.id].q) : <span className={t.fraco}>—</span>}</td>)}<td className="text-right px-2 font-black">{n0(pedidos.reduce((s, p) => s + (p.itens?.[l.item.id]?.q || 0), 0))}</td></tr>)}
            <tr className={`border-t-2 ${t.linha}`}><td className={`py-2 px-2 font-black sticky left-0 ${isDark ? 'bg-slate-900' : 'bg-white'}`}>Valor</td>{vis.map(p => <td key={p.id} className="text-right px-3 whitespace-nowrap font-black">{brlK(totalPedido(p))}</td>)}<td className="text-right px-2 font-black whitespace-nowrap">{brlK(pedidos.reduce((s, p) => s + totalPedido(p), 0))}</td></tr></tbody>
        </table></div>
      </section>
    </div>
  );
}

function Editor({ an, pedidos, reajustes, isDark, salvar, apagar, pedido, voltar }) {
  const t = tema(isDark), novo = !!pedido.novo;
  const [data, setData] = useState(novo ? an.proximo : pedido.data);
  const [status, setStatus] = useState(pedido.status || 'programado');
  const [recebidoEm, setRecebidoEm] = useState(pedido.recebidoEm || '');
  const outros = pedidos.filter(p => p.id !== pedido.id);
  const preco0 = (i, d) => precoEm(i, d, outros, reajustes);
  const [pz, setPz] = useState(() => Object.fromEntries(an.linhas.filter(l => pedido.itens?.[l.item.id]).map(l => [l.item.id, pedido.itens[l.item.id].q])));
  const [precos, setPrecos] = useState(() => Object.fromEntries(Object.entries(pedido.itens || {}).filter(([, x]) => x.p).map(([id, x]) => [id, p2(x.p)])));
  const [estado, setEstado] = useState('');
  const sug = useMemo(() => sugerir(an, data, pedido.id), [an, data, pedido.id]);
  const itens = an.linhas.filter(l => l.item.ativo !== false || pz[l.item.id]);
  const precoDe = (i) => precos[i.id] !== undefined ? num(precos[i.id]) : preco0(i, data) || 0;
  const set = (i, q) => { setEstado(''); setPz(o => ({ ...o, [i.id]: Math.max(0, q) })); };
  const total = itens.reduce((s, l) => s + (pz[l.item.id] || 0) * precoDe(l.item), 0), pecas = itens.reduce((s, l) => s + (pz[l.item.id] || 0), 0);
  const quebrados = itens.filter(l => (pz[l.item.id] || 0) % l.item.lote);
  const aberto = status !== 'recebido';
  const cobre = (l) => { // meses de estoque logo depois que este pedido chega
    if (!l.d || !aberto) return null;
    const cheg = somaDias(data < an.hoje ? an.hoje : data, an.cfg.prazo);
    const { final } = projetar({ estoque: l.estoque, d: l.d, entradas: l.entradas.filter(e => e.pedido !== pedido.id && e.data <= cheg), hoje: an.hoje, ate: cheg });
    return (final + (pz[l.item.id] || 0)) / l.d / MES;
  };
  const gravar = async () => {
    if (!aberto && (!recebidoEm || recebidoEm > hojeISO())) { setEstado('data'); return; }
    const m = {}; an.linhas.forEach(({ item: i }) => { const q = pz[i.id] || 0, p = precoDe(i); if (q || pedido.itens?.[i.id]) m[i.id] = { q, p: p || null }; });
    setEstado('salvando');
    try { await salvar({ ...(novo ? { id: `ped-${data}-${Date.now().toString(36)}` } : pedido), data, status, recebidoEm: aberto ? '' : recebidoEm, itens: m }, novo ? 'Criou pedido' : 'Alterou pedido'); voltar(); } catch (e) { console.error(e); setEstado('erro'); }
  };
  const imprimir = () => {
    const w = window.open('', '_blank'); if (!w) { alert('O navegador bloqueou a janela de impressão.'); return; }
    const e = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Pedido SOMA ${dt(data)}</title><style>@page{size:A4;margin:14mm}body{font:11px Arial;color:#111}h1{font-size:16px;margin:0}header{display:flex;justify-content:space-between;border-bottom:2px solid #1F1D57;padding-bottom:6px;margin-bottom:10px}table{width:100%;border-collapse:collapse}th{background:#1F1D57;color:#fff;text-align:right;padding:5px 6px;font-size:10px}td{padding:4px 6px;border-bottom:1px solid #ddd;text-align:right}th:nth-child(-n+2),td:nth-child(-n+2){text-align:left}tfoot td{border-top:2px solid #111;font-weight:bold}</style><header><div><h1>PEDIDO VARIVELOX · SOMA</h1>Quantidades em caixas fechadas</div><div>Data do pedido: ${dt(data)}</div></header><table><thead><tr><th>Cód</th><th>Descrição</th><th>Peças/cx</th><th>Caixas</th><th>Peças</th><th>Preço</th><th>Total</th></tr></thead><tbody>${itens.filter(l => pz[l.item.id]).map(({ item: i }) => `<tr><td>${e(i.cod)}</td><td>${e(i.nome)}</td><td>${i.lote}</td><td>${(pz[i.id] / i.lote).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</td><td><b>${n0(pz[i.id])}</b></td><td>${brl(precoDe(i))}</td><td>${brl(pz[i.id] * precoDe(i))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="4">TOTAL</td><td>${n0(pecas)}</td><td></td><td>${brl(total)}</td></tr></tfoot></table></html>`);
    w.document.close(); setTimeout(() => w.print(), 300);
  };
  const temSug = Object.values(sug).some(Boolean);
  return (
    <section className={`${t.card} p-4`}>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <button onClick={voltar} aria-label="Voltar aos pedidos" className={`p-2.5 rounded-xl ${t.suave}`}><ArrowLeft size={18} /></button>
        <p className="text-base font-black flex-1 min-w-[140px] pb-2">{novo ? 'Novo pedido' : `Pedido de ${dt(pedido.data)}`}</p>
        <label className={`text-xs ${t.fraco}`}>Data do pedido<input type="date" value={data} onChange={e => e.target.value && setData(e.target.value)} className={`${t.campo} block px-3 py-2 text-sm mt-1`} /></label>
        <label className={`text-xs ${t.fraco}`}>Situação<select value={status} onChange={e => { setStatus(e.target.value); if (e.target.value === 'recebido' && !recebidoEm) setRecebidoEm(hojeISO()); }} className="theme-select border-2 rounded-lg block px-3 py-2 text-sm mt-1">{Object.entries(STATUS_PEDIDO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        {!aberto && <label className={`text-xs ${t.fraco}`}>Chegou em<input type="date" max={hojeISO()} value={recebidoEm} onChange={e => setRecebidoEm(e.target.value)} className={`${t.campo} block px-3 py-2 text-sm mt-1`} /></label>}
      </div>
      {aberto && <div className={`flex flex-wrap items-center gap-3 rounded-xl p-3 mb-2 ${t.suave}`}><p className="flex-1 min-w-[200px] text-xs">{temSug ? `Sugestão: chegar em ${an.cfg.prazo} dias, durar até o pedido seguinte e ainda ter ${an.cfg.seguranca} dias de segurança.` : `Pelas regras atuais (chega em ${an.cfg.prazo} dias, pedido a cada ${an.cfg.intervalo}, ${an.cfg.seguranca} de segurança), nenhum item precisa entrar neste pedido.`}</p>{temSug && <button className={t.botao2} onClick={() => setPz(Object.fromEntries(itens.map(l => [l.item.id, sug[l.item.id] * l.item.lote])))}><Sparkles size={16} /> Usar sugestão</button>}</div>}
      <div>{itens.map(l => { const i = l.item, q = pz[i.id] || 0, c = cobre(l), cx = q / i.lote; return (
        <div key={i.id} data-item={i.id} className={`py-3 border-t ${t.linha} grid grid-cols-2 md:grid-cols-[minmax(170px,1.4fr)_auto_90px_120px_110px] gap-x-4 gap-y-2 items-center`}>
          <div className="col-span-2 md:col-span-1"><p className="text-sm">{i.curto} <span className={`text-xs ${t.fraco}`}>{i.cod}</span></p><p className={`text-xs ${t.fraco}`}>Caixa com {i.lote}{aberto && sug[i.id] ? ` · sugestão ${sug[i.id]} cx` : ''}</p></div>
          <div className="flex items-center gap-1"><button aria-label={`Menos uma caixa de ${i.curto}`} onClick={() => set(i, (Math.ceil(cx) - 1) * i.lote)} disabled={!q} className={`w-10 h-10 rounded-lg flex items-center justify-center disabled:opacity-30 ${t.suave}`}><Minus size={16} /></button>
            <input inputMode="numeric" aria-label={`Caixas de ${i.curto}`} value={Number.isInteger(cx) ? cx : cx.toFixed(1).replace('.', ',')} onChange={e => set(i, (parseInt(e.target.value.replace(/\D/g, '')) || 0) * i.lote)} onFocus={e => e.target.select()} className={`${t.campo} w-14 h-10 text-center text-base`} />
            <button aria-label={`Mais uma caixa de ${i.curto}`} onClick={() => set(i, (Math.floor(cx) + 1) * i.lote)} className={`w-10 h-10 rounded-lg flex items-center justify-center ${t.suave}`}><Plus size={16} /></button></div>
          <p className="text-right text-sm font-black">{n0(q)} <span className={`text-xs font-bold ${t.fraco}`}>pç</span></p>
          <label className={`text-xs ${t.fraco} flex items-center gap-1`}>R$<input inputMode="decimal" aria-label={`Preço de ${i.curto}`} value={precos[i.id] ?? p2(preco0(i, data))} onChange={e => setPrecos(o => ({ ...o, [i.id]: e.target.value.replace(/[^\d.,]/g, '') }))} className={`${t.campo} w-20 px-2 py-2 text-sm text-right`} /></label>
          <div className="text-right"><p className="text-sm">{brl(q * precoDe(i))}</p>{c != null && <p className={`text-xs ${t.fraco}`}>dura {n1(c)} meses</p>}</div>
        </div>); })}</div>
      {quebrados.length > 0 && <p className="text-xs mt-2">Fora de caixa fechada: {quebrados.map(l => l.item.curto).join(', ')}.</p>}
      <div className={`border-t-2 ${t.linha} pt-4 mt-2 flex flex-wrap items-end gap-3`}>
        <div className="flex-1 min-w-[200px]"><p className="text-xl font-black">{brl(total)}</p><p className={`text-xs ${t.fraco}`}>{n0(pecas)} peças{an.cfg.acrescimo ? ` · com ${String(an.cfg.acrescimo).replace('.', ',')}%: ${brl(total * (1 + an.cfg.acrescimo / 100))}` : ''}</p>{(estado === 'erro' || estado === 'data') && <p role="alert" className="text-xs text-red-500 mt-1">{estado === 'data' ? 'Preencha o dia em que chegou (até hoje).' : 'Não consegui gravar. Tente de novo.'}</p>}</div>
        {!novo && <button className={`${t.botao2} text-red-500`} onClick={async () => { if (confirm(`Apagar o pedido de ${dt(pedido.data)} (${brl(totalPedido(pedido))})? Não dá para desfazer.`)) { await apagar(pedido); voltar(); } }}><Trash2 size={16} /> Apagar</button>}
        <button className={t.botao2} disabled={!pecas} onClick={imprimir}><Printer size={16} /> PDF</button>
        <button className={t.botao} disabled={!pecas || estado === 'salvando'} onClick={gravar}>{estado === 'salvando' ? 'Gravando...' : 'Gravar pedido'}</button>
      </div>
    </section>
  );
}
