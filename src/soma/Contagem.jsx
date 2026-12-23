import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { conferir, hojeISO } from './modelo.js';
import { Titulo, dt, n0, tema } from './ui';

const RASC = 'vx-soma-contagem';
export default function Contagem({ an, contagens, pedidos, isDark, salvar, apagar }) {
  const t = tema(isDark);
  const ini = () => { try { return JSON.parse(localStorage.getItem(RASC)) || null; } catch { return null; } };
  const [data, setData] = useState(() => ini()?.data || hojeISO());
  const [v, setV] = useState(() => ini()?.v || {});
  const [estado, setEstado] = useState('');
  useEffect(() => { if (Object.keys(v).length) localStorage.setItem(RASC, JSON.stringify({ data, v })); else localStorage.removeItem(RASC); }, [data, v]);
  const itens = an.linhas.map(l => l.item).filter(i => i.ativo !== false);
  const lido = (i) => { const x = v[i.id]; if (!x || (x.cx === '' && x.av === '') || (x.cx == null && x.av == null)) return null; const cx = parseInt(x.cx) || 0, av = parseInt(x.av) || 0; return { cx, av, q: cx * i.lote + av }; };
  const feitos = itens.filter(lido);
  const mudar = (id, k, val) => { setEstado(''); setV(o => ({ ...o, [id]: { ...o[id], [k]: val.replace(/\D/g, '').slice(0, 6) } })); };
  // Digitou o total: o sistema separa em caixas fechadas e soltas.
  const mudarTotal = (i, val) => { setEstado(''); const s = val.replace(/\D/g, '').slice(0, 7), q = parseInt(s); setV(o => ({ ...o, [i.id]: s === '' ? { cx: '', av: '' } : { cx: String(Math.floor(q / i.lote)), av: String(q % i.lote) } })); };
  const ordem = useMemo(() => [...contagens].sort((a, b) => b.data.localeCompare(a.data)), [contagens]);
  const existe = contagens.find(c => c.data === data);

  const gravar = async () => {
    const faltam = itens.filter(i => !lido(i));
    const erros = itens.filter(i => lido(i) && conferir(i, lido(i).q, data, an.porId[i.id], contagens, pedidos)?.tipo === 'erro');
    const avisos = [];
    if (existe) avisos.push(`Já existe uma contagem de ${dt(data)}. Os itens preenchidos vão substituir os dela.`);
    if (faltam.length) avisos.push(`${faltam.length} itens sem contagem ficam com o valor anterior: ${faltam.map(i => i.curto).join(', ')}.`);
    if (erros.length) avisos.push(`Estes itens não fecham: ${erros.map(i => i.curto).join(', ')}.`);
    if (avisos.length && !confirm(avisos.join('\n\n') + '\n\nGravar mesmo assim?')) return;
    setEstado('salvando');
    try { await salvar(data, Object.fromEntries(feitos.map(i => [i.id, lido(i)]))); setV({}); setEstado('ok'); } catch (e) { console.error(e); setEstado('erro'); }
  };

  return (
    <div className="space-y-4">
      <section className={`${t.card} p-4`}>
        <Titulo sub="Digite as caixas fechadas e as peças soltas, ou direto o total. Um preenche o outro. Nos pacotes, conte só os virgens, sem os já bobinados."
          acao={<label className="text-xs text-slate-500">Data da contagem<input type="date" value={data} max={hojeISO()} onChange={e => setData(e.target.value)} className={`${t.campo} block px-3 py-2 text-sm mt-1`} /></label>}>Nova contagem</Titulo>
        <div>{itens.map(i => {
          const x = lido(i), c = x && conferir(i, x.q, data, an.porId[i.id], contagens, pedidos), l = an.porId[i.id];
          return (
            <div key={i.id} data-item={i.id} className={`py-3 border-t ${t.linha} grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(180px,1fr)_auto_110px] gap-x-4 gap-y-2 items-center`}>
              <div className="col-span-2 sm:col-span-1"><p className="text-sm">{i.curto} <span className={`text-xs ${t.fraco}`}>{i.cod}</span></p><p className={`text-xs ${t.fraco}`}>Caixa com {i.lote} · esperado hoje: ~{n0(l.estoque)}</p></div>
              <div className="flex items-end gap-2">
                <label className={`text-xs ${t.fraco}`}>Caixas<input inputMode="numeric" aria-label={`Caixas de ${i.curto}`} value={v[i.id]?.cx ?? ''} onChange={e => mudar(i.id, 'cx', e.target.value)} className={`${t.campo} block w-20 px-3 py-2.5 text-base text-center mt-1`} /></label>
                <span className={`pb-3 ${t.fraco}`}>+</span>
                <label className={`text-xs ${t.fraco}`}>Soltas<input inputMode="numeric" aria-label={`Peças soltas de ${i.curto}`} value={v[i.id]?.av ?? ''} onChange={e => mudar(i.id, 'av', e.target.value)} className={`${t.campo} block w-20 px-3 py-2.5 text-base text-center mt-1`} /></label>
              </div>
              <div className="text-right"><label className={`text-xs ${t.fraco}`}>Total de peças<input inputMode="numeric" aria-label={`Total de ${i.curto}`} value={x ? x.q : ''} onChange={e => mudarTotal(i, e.target.value)} className={`${t.campo} block w-24 ml-auto px-3 py-2.5 text-base text-right mt-1`} /></label>{c && !c.tipo && <p className={`text-xs mt-1 ${t.fraco}`}>saíram {n0(c.saiu)}</p>}</div>
              {c?.tipo && <p role="alert" className="col-span-2 sm:col-span-3 text-xs flex gap-2 items-start"><span style={{ color: c.tipo === 'erro' ? '#dc2626' : '#c2410c' }}><AlertTriangle size={14} /></span>{c.txt}</p>}
              {x && x.av >= i.lote && <p className="col-span-2 sm:col-span-3 text-xs">As soltas passam de uma caixa ({i.lote}). Confira se não é o total.</p>}
            </div>);
        })}</div>
        <div className={`flex flex-wrap items-center gap-3 pt-4 border-t ${t.linha}`}>
          <p className={`flex-1 text-sm ${t.fraco}`}>{estado === 'ok' ? 'Contagem gravada.' : estado === 'erro' ? 'Não consegui gravar. Seus números continuam aqui; tente de novo.' : `${feitos.length} de ${itens.length} itens contados${feitos.length ? ' · rascunho guardado neste aparelho' : ''}`}</p>
          <button className={t.botao} disabled={!feitos.length || !data || data > hojeISO() || estado === 'salvando'} onClick={gravar}><Save size={16} /> {estado === 'salvando' ? 'Gravando...' : 'Gravar contagem'}</button>
        </div>
      </section>

      <section className={`${t.card} p-4`}>
        <Titulo sub="Peças em cada contagem. Embaixo, em cinza, o que saiu desde a contagem anterior.">Contagens anteriores</Titulo>
        {!ordem.length ? <p className={`text-sm ${t.fraco}`}>Nenhuma contagem ainda.</p> :
          <div className="overflow-x-auto custom-scrollbar"><table className="text-sm min-w-full"><thead><tr><th className="text-left py-2 px-2"><span className={`text-xs ${t.fraco}`}>Item</span></th>
            {ordem.slice(0, 12).map(c => <th key={c.id} className="text-right px-3 whitespace-nowrap font-bold text-xs">{dt(c.data)}<button aria-label={`Apagar contagem de ${dt(c.data)}`} onClick={() => confirm(`Apagar a contagem de ${dt(c.data)}? Não dá para desfazer.`) && apagar(c)} className="ml-1 p-1 align-middle text-slate-400 hover:text-red-500"><Trash2 size={12} /></button><br /><span className={`font-normal ${t.fraco}`}>{c.por}</span></th>)}</tr></thead>
            <tbody>{an.linhas.map(l => <tr key={l.item.id} data-item={l.item.id} className={`border-t ${t.linha}`}><td className="py-2 px-2 whitespace-nowrap">{l.item.curto}</td>
              {ordem.slice(0, 12).map(c => { const x = c.itens?.[l.item.id], s = l.saidas.find(y => y.ate === c.data); return <td key={c.id} data-col={c.id} className="text-right px-3 whitespace-nowrap">{x ? <>{n0(x.q)}<br /><span className={`text-xs ${t.fraco}`}>{s ? (s.q < 0 ? <span style={{ color: '#dc2626' }}>não fecha</span> : `saiu ${n0(s.q)}`) : `${x.cx} cx${x.av ? ` + ${x.av}` : ''}`}</span></> : '—'}</td>; })}</tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
