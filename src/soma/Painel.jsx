import React, { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight } from 'lucide-react';
import { projetar, somaDias, sugerir, totalPedido, dias } from './modelo.js';
import { Selo, Titulo, brl, brlK, dt, mesAno, n0, n1, tema } from './ui';

const Dica = ({ active, payload, isDark, f }) => active && payload?.length ? <div className={`px-3 py-2 rounded-lg border text-xs shadow-lg ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>{f(payload[0].payload)}</div> : null;

const CHAVE = 'soma-contar-caminho';
const lerEscolha = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };

// O que está a caminho só entra na duração, situação e previsão se a pessoa ligar. A sugestão de compra
// usa sempre a conta completa (anCom), para não pedir de novo o que já foi pedido.
export default function Painel({ anCom, anSem, pedidos, isDark, ir, novoPedido }) {
  const t = tema(isDark);
  const [contar, setContar] = useState(lerEscolha);
  const mudar = () => { const v = !contar; setContar(v); try { localStorage.setItem(CHAVE, v ? '1' : '0'); } catch { /* sem armazenamento: vale só agora */ } };
  const an = contar ? anCom : anSem;
  const ativas = an.linhas.filter(l => l.d > 0);
  const [sel, setSel] = useState('');
  const pior = [...ativas].sort((a, b) => a.mesesTotal - b.mesesTotal)[0];
  const l = an.porId[sel] || pior;
  const sug = useMemo(() => sugerir(anCom, anCom.proximo), [anCom]);
  const itensSug = anCom.linhas.filter(x => sug[x.item.id] > 0);
  const valorSug = itensSug.reduce((s, x) => s + sug[x.item.id] * x.item.lote * (x.preco || 0), 0);
  const urg = ativas.filter(x => x.pedirAte).sort((a, b) => a.pedirAte.localeCompare(b.pedirAte))[0];
  const valor = an.linhas.reduce((s, x) => s + x.valor, 0);
  const gastoMes = an.linhas.reduce((s, x) => s + x.gastoMes, 0);
  const criticos = ativas.filter(x => x.status === 'falta' || x.status === 'antecipar');
  const semCont = an.ultCont ? dias(an.ultCont.data, an.hoje) : null;

  const proj = useMemo(() => {
    if (!l) return [];
    return projetar({ estoque: l.estoque, d: l.d, entradas: l.entradas, hoje: an.hoje, ate: somaDias(an.hoje, 300) }).serie.filter((_, i) => i % 5 === 0).map(x => ({ ...x, q: Math.round(x.q) }));
  }, [l, an.hoje]);
  const perto = (d) => proj.reduce((a, b) => Math.abs(dias(b.data, d)) < Math.abs(dias(a.data, d)) ? b : a, proj[0])?.data;
  const gastos = useMemo(() => {
    const m = {}; pedidos.forEach(p => { const v = totalPedido(p); if (v) m[p.data] = { data: p.data, v: (m[p.data]?.v || 0) + v, aberto: p.status !== 'recebido' }; });
    return Object.values(m).sort((a, b) => a.data.localeCompare(b.data)).slice(-12);
  }, [pedidos]);
  const medidas = ['39', '45', '49'].map(m => {
    const f = (tp) => an.linhas.filter(x => x.item.medida === m && x.item.tipo === tp).reduce((s, x) => s + x.contado, 0);
    return { m, r: f('rotor'), p: f('pacote') };
  });

  const Kpi = ({ r, v, s, alerta }) => <div className={`${t.card} p-4`}><p className={`text-xs ${t.fraco}`}>{r}</p><p className="text-2xl font-black mt-1 leading-tight" style={alerta ? { color: isDark ? '#fb923c' : '#c2410c' } : undefined}>{v}</p><p className={`text-xs mt-1 ${t.fraco}`}>{s}</p></div>;
  if (!l) return <div className={`${t.card} p-6 text-sm`}>Ainda não há pedidos ou contagens da SOMA para analisar.</div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi r="Pedir de novo até" v={!urg ? '—' : urg.pedirAte <= an.hoje ? 'Já' : dt(urg.pedirAte)} s={!urg ? 'Nenhum item acaba nos próximos 2 anos' : `Primeiro item: ${urg.item.curto}`} alerta={!!urg && urg.pedirAte <= an.hoje} />
        <Kpi r="Precisam de atenção" v={criticos.length} s={criticos.length ? criticos.map(x => x.item.curto).join(', ') : 'Nenhum item perto de faltar'} alerta={criticos.length > 0} />
        <Kpi r="Estoque contado" v={brlK(valor)} s={`Consumo de cerca de ${brlK(gastoMes)} por mês`} />
        <Kpi r="Última contagem" v={an.ultCont ? dt(an.ultCont.data) : '—'} s={semCont === null ? 'Lance a primeira contagem' : semCont > 35 ? `Há ${semCont} dias: hora de contar de novo` : `Há ${semCont} dias`} alerta={semCont === null || semCont > 35} />
      </div>

      <section className={`${t.card} p-4`}>
        <Titulo sub={(itensSug.length ? `Descontando o que já está a caminho, no pedido de ${dt(an.proximo)} entram ${itensSug.length} itens, cerca de ${brlK(valorSug)}. ` : `Descontando o que já está a caminho, nada precisa entrar no pedido previsto para ${dt(an.proximo)}. `) + (ativas.some(x => x.fonte !== 'contagem') ? 'O consumo ainda é estimado pelo ritmo das compras. A cada contagem mensal, passa a valer a saída real.' : 'Consumo calculado pelas contagens mensais.')}
          acao={<button className={t.botao} onClick={novoPedido}>Montar pedido <ArrowRight size={16} /></button>}>Quanto tempo o estoque dura</Titulo>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
          <button role="switch" aria-checked={contar} onClick={mudar} className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${t.suave}`}>
            <span className={`w-9 h-5 rounded-full p-0.5 transition-colors ${contar ? 'bg-green-600' : isDark ? 'bg-slate-600' : 'bg-slate-400'}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${contar ? 'translate-x-4' : ''}`} /></span>
            Contar o que está a caminho</button>
          <p className={`text-xs ${t.fraco}`}>{contar ? 'A duração já soma os pedidos que ainda não chegaram.' : 'A duração usa só o estoque, sem os pedidos que ainda não chegaram.'}</p>
        </div>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs">{['Item', an.ultCont ? `Contado ${dt(an.ultCont.data).slice(0, 5)}` : 'Contado', 'Hoje (estimado)', 'A caminho', 'Consumo/mês', 'Dura até', 'Situação', 'Pedir até'].map((h, i) => <th key={h} className={`py-2 px-2 font-bold whitespace-nowrap ${i && i < 5 ? 'text-right' : ''}`}><span className={t.fraco}>{h}</span></th>)}</tr></thead>
            <tbody>{an.linhas.map(x => (
              <tr key={x.item.id} data-item={x.item.id} onClick={() => x.d > 0 && setSel(x.item.id)} className={`border-t ${t.linha} ${x.d > 0 ? 'cursor-pointer' : 'opacity-60'} ${l.item.id === x.item.id ? t.suave : ''}`}>
                <td className="py-2 px-2 whitespace-nowrap">{x.item.curto} <span className={`text-xs ${t.fraco}`}>{x.item.cod}</span></td>
                <td className="px-2 text-right">{x.contagem ? n0(x.contado) : '—'}</td>
                <td className="px-2 text-right">{n0(x.estoque)}</td>
                <td className={`px-2 text-right ${contar ? '' : t.fraco}`}>{x.aCaminho ? n0(x.aCaminho) : '—'}</td>
                <td className="px-2 text-right">{x.d ? n0(x.mes) : '—'}</td>
                <td className="px-2 whitespace-nowrap">{x.d ? <>{mesAno(x.acaba) === '—' ? 'mais de 2 anos' : mesAno(x.acaba)} <span className={`text-xs ${t.fraco}`}>{n1(x.mesesTotal)} meses</span></> : '—'}</td>
                <td className="px-2"><Selo s={x.status} isDark={isDark} /></td>
                <td className="px-2 whitespace-nowrap">{x.d && x.pedirAte ? x.pedirAte <= an.hoje ? 'Já' : dt(x.pedirAte) : '—'}{sug[x.item.id] > 0 && <span className={`text-xs ml-2 ${t.fraco}`}>{sug[x.item.id]} cx no próximo</span>}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <p className={`text-xs mt-2 ${t.fraco}`}>"Hoje (estimado)" é o número contado, mais o que chegou depois, menos o consumo previsto desde a contagem.</p>
      </section>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className={`${t.card} p-4`}>
          <Titulo sub={`${contar ? 'Já soma os pedidos a caminho.' : 'Sem os pedidos a caminho.'} Linha tracejada: segurança de ${an.cfg.seguranca} dias (${n0(l.minimo)} peças).`}
            acao={<select aria-label="Item da previsão" value={l.item.id} onChange={e => setSel(e.target.value)} className="theme-select border-2 rounded-lg px-2 py-2 text-sm">{ativas.map(x => <option key={x.item.id} value={x.item.id}>{x.item.curto}</option>)}</select>}>Previsão do estoque</Titulo>
          <div className="h-60"><ResponsiveContainer width="100%" height="100%">
            <AreaChart data={proj} margin={{ top: 18, right: 26, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={t.grade} />
              <XAxis dataKey="data" tickFormatter={mesAno} interval={11} tick={{ fontSize: 11, fill: t.eixo }} axisLine={{ stroke: t.grade }} tickLine={false} />
              <YAxis tickFormatter={n0} width={52} tick={{ fontSize: 11, fill: t.eixo }} axisLine={false} tickLine={false} />
              <Tooltip content={<Dica isDark={isDark} f={p => <><b>{n0(p.q)} peças</b><br />{dt(p.data)}</>} />} />
              <ReferenceLine y={l.minimo} stroke={t.eixo} strokeDasharray="5 4" />
              {l.entradas.map(e => <ReferenceLine key={e.pedido} x={perto(e.data)} stroke={t.eixo} label={{ value: `+${n0(e.q)}`, position: 'top', fontSize: 11, fill: t.eixo }} />)}
              <Area dataKey="q" stroke={t.serie} strokeWidth={2} fill={t.serie} fillOpacity={0.12} isAnimationActive={false} />
            </AreaChart></ResponsiveContainer></div>
        </section>
        <section className={`${t.card} p-4`}>
          <Titulo sub="Quantidade vezes o preço de cada pedido, sem o acréscimo. Barra clara: ainda não recebido.">Valor dos últimos pedidos</Titulo>
          <div className="h-60"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={gastos} margin={{ top: 18, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={t.grade} />
              <XAxis dataKey="data" tickFormatter={mesAno} tick={{ fontSize: 11, fill: t.eixo }} axisLine={{ stroke: t.grade }} tickLine={false} interval="preserveStartEnd" />
              <YAxis tickFormatter={v => `${v / 1000} mil`} width={52} tick={{ fontSize: 11, fill: t.eixo }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: t.grade, opacity: 0.5 }} content={<Dica isDark={isDark} f={p => <><b>{brl(p.v)}</b><br />{dt(p.data)}{p.aberto ? ' · não recebido' : ''}</>} />} />
              <Bar dataKey="v" maxBarSize={24} isAnimationActive={false} shape={({ x, y, width, height, payload }) => <path d={`M${x},${y + height}V${y + 4}q0,-4 4,-4H${x + width - 4}q4,0 4,4V${y + height}Z`} fill={t.serie} fillOpacity={payload.aberto ? 0.4 : 1} />} />
            </BarChart></ResponsiveContainer></div>
        </section>
      </div>

      <section className={`${t.card} p-4`}>
        <Titulo sub="Cada motor usa 1 rotor e 1 pacote, mas parte dos pacotes vira estator vendido avulso ou guardado em estoque. Por isso é normal sobrar rotor." acao={<button className={t.botao2} onClick={() => ir('contagem')}>Fazer contagem</button>}>Rotores e pacotes na última contagem</Titulo>
        <div className="grid sm:grid-cols-3 gap-3">{medidas.map(({ m, r, p }) => (
          <div key={m} className={`rounded-xl p-3 ${t.suave}`}><p className="text-sm font-black mb-2">{m} mm</p>
            {[['Rotores', r], ['Pacotes', p]].map(([nome, v]) => <div key={nome} className="mb-1.5"><div className="flex justify-between text-xs"><span>{nome}</span><span>{n0(v)}</span></div><div className="h-2 mt-1 rounded-r" style={{ width: `${Math.max(1, v / Math.max(r, p, 1) * 100)}%`, background: t.serie }} /></div>)}
            <p className={`text-xs mt-2 ${t.fraco}`}>{r === p ? 'Iguais' : `${n0(Math.abs(r - p))} ${r > p ? 'rotores' : 'pacotes'} a mais`}</p></div>))}</div>
      </section>
    </div>
  );
}
