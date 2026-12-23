// Tela "Importar": lê o relatório do ERP (saídas do mês) ou a Proforma do fornecedor (novo lote),
// mostra uma prévia e só grava depois que o usuário confirma.
import { registrar } from './acessos';
import React, { useState, useMemo } from 'react';
import { FileSpreadsheet, FileText, Upload, Check, AlertTriangle, Loader2, X, Ghost } from 'lucide-react';
import { db, appId, doc, writeBatch } from './db';
import { lerRelatorioERP, lerProformaPDF, encontrarProduto, OPERACOES_SAIDA } from './importadores';
import { fmtUSD, fmtBRL } from './cotacao';

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const ref = (col, id) => doc(db, 'artifacts', appId, 'public', 'data', col, id);
const vendaAtual = (p, ano, mes) => {
  const v = p?.sales?.[String(ano)];
  if (Array.isArray(v)) return parseInt(v[mes]) || 0;
  if (v && typeof v === 'object') return parseInt(v[String(mes)]) || 0;
  return 0;
};
const arrayDoAno = (p, ano) => {
  const v = p?.sales?.[String(ano)];
  const arr = Array(12).fill(0);
  if (Array.isArray(v)) v.forEach((x, i) => { if (i < 12) arr[i] = parseInt(x) || 0; });
  else if (v && typeof v === 'object') Object.entries(v).forEach(([i, x]) => { if (parseInt(i) < 12) arr[parseInt(i)] = parseInt(x) || 0; });
  return arr;
};

export default function Importar({ products, purchaseOrders, salesPeriods, isDark, cotacao }) {
  const [modo, setModo] = useState(null); // 'erp' | 'pi'
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState('');
  const [erp, setErp] = useState(null);
  const [pi, setPi] = useState(null);
  const [escolhas, setEscolhas] = useState({}); // índice do item da PI -> productId escolhido à mão
  const [lote, setLote] = useState({ order_num: '', order_date: '', usd_rate: '', isGhost: true });
  const [confirmando, setConfirmando] = useState(false);

  const cartao = `rounded-2xl border-2 p-4 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`;
  const porCod = useMemo(() => Object.fromEntries(products.map(p => [String(p.cod), p])), [products]);
  const ordenados = useMemo(() => [...products].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)), [products]);

  const limpar = () => { setErp(null); setPi(null); setEscolhas({}); setErro(''); setConfirmando(false); };

  const abrirArquivo = async (e, tipo) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    limpar(); setFeito(''); setModo(tipo); setCarregando(true);
    try {
      const buf = await f.arrayBuffer();
      if (tipo === 'erp') {
        const r = lerRelatorioERP(buf);
        if (!r.resumo.length) throw new Error('Não encontrei lançamentos neste arquivo. Confira se é o relatório de movimentos exportado em Excel (XLS).');
        setErp({ ...r, arquivo: f.name });
      } else {
        const r = await lerProformaPDF(buf);
        if (!r.itens.length) throw new Error('Não encontrei itens nesta Proforma. O PDF pode ser uma imagem escaneada.');
        const nums = purchaseOrders.map(o => parseInt(o.order_num) || 0);
        setLote({ order_num: String(Math.max(0, ...nums) + 1), order_date: r.data || new Date().toISOString().slice(0, 10), usd_rate: cotacao?.valor ? cotacao.valor.toFixed(4) : '', isGhost: true });
        setPi({ ...r, arquivo: f.name });
      }
    } catch (err) { console.error(err); setErro(err.message || 'Erro ao ler o arquivo.'); }
    setCarregando(false);
  };

  // ------------------------------------------------------------------ ERP
  const linhasERP = useMemo(() => (erp?.resumo || []).map(r => {
    const p = porCod[r.cod];
    return { ...r, produto: p, atual: p ? vendaAtual(p, r.ano, r.mes) : null };
  }), [erp, porCod]);

  const gravarERP = async () => {
    const batch = writeBatch(db);
    const porProduto = {};
    for (const l of linhasERP.filter(l => l.produto)) {
      const p = l.produto;
      porProduto[p.id] ||= { p, sales: { ...(p.sales || {}) } };
      const arr = arrayDoAno({ sales: porProduto[p.id].sales }, l.ano);
      arr[l.mes] = Math.round(l.total);
      porProduto[p.id].sales[String(l.ano)] = arr;
    }
    Object.values(porProduto).forEach(({ p, sales }) => batch.update(ref('products', p.id), { sales }));
    const mesesNovos = [...new Set(linhasERP.map(l => `${l.mes}-${l.ano}`))].filter(k => !salesPeriods.some(sp => sp.id === `p-${k}`));
    mesesNovos.forEach(k => { const [m, a] = k.split('-'); batch.set(ref('salesPeriods', `p-${k}`), { month: parseInt(m), year: a, isGhost: false }); });
    await batch.commit();
    registrar('importacao', 'Importou relatório do ERP', `${Object.keys(porProduto).length} itens · ${[...new Set(linhasERP.map(l => `${String(l.mes + 1).padStart(2, '0')}/${l.ano}`))].join(', ')}`);
    return `${Object.keys(porProduto).length} itens atualizados${mesesNovos.length ? ` e ${mesesNovos.length} mês(es) criado(s)` : ''}.`;
  };

  // ------------------------------------------------------------------ Proforma
  const linhasPI = useMemo(() => (pi?.itens || []).map((it, i) => {
    const auto = encontrarProduto(it, products);
    const escolhido = escolhas[i] !== undefined ? products.find(p => p.id === escolhas[i]) || null : auto.produto;
    return { ...it, i, auto, produto: escolhido, manual: escolhas[i] !== undefined };
  }), [pi, products, escolhas]);
  const somaPI = linhasPI.reduce((s, l) => ({ q: s.q + l.qtd, v: s.v + l.totalUSD }), { q: 0, v: 0 });
  const bateTotal = pi?.totalDeclarado ? Math.abs(pi.totalDeclarado.usd - somaPI.v) < 0.01 && pi.totalDeclarado.qtd === somaPI.q : null;
  const jaImportada = pi?.inv && purchaseOrders.find(o => o.supplier_ref === pi.inv);

  const gravarPI = async () => {
    const orderId = `order-${Date.now()}`;
    const batch = writeBatch(db);
    const rate = parseFloat(String(lote.usd_rate).replace(',', '.'));
    batch.set(ref('purchaseOrders', orderId), {
      order_num: String(lote.order_num), order_date: lote.order_date, arrival_date: '', invoice: '',
      isGhost: !!lote.isGhost, supplier_ref: pi.inv || '', supplier: pi.fornecedor || '',
      usd_rate: isNaN(rate) ? '' : String(rate), total_usd: Math.round(somaPI.v * 100) / 100
    });
    const porProduto = {};
    for (const l of linhasPI.filter(l => l.produto)) {
      const p = l.produto;
      porProduto[p.id] ||= { p, qtd: 0, preco: l.precoUSD, nomes: new Set() };
      porProduto[p.id].qtd += l.qtd;
      porProduto[p.id].preco = l.precoUSD;
      if (l.manual) porProduto[p.id].nomes.add(l.descricao);
    }
    Object.values(porProduto).forEach(({ p, qtd, preco, nomes }) => {
      const upd = {
        purchases_map: { ...(p.purchases_map || {}), [orderId]: qtd },
        price_history: { ...(p.price_history || {}), [orderId]: preco },
        price_usd: preco,
        price_source: 'proforma'
      };
      if (nomes.size === 1) upd.supplier_name = [...nomes][0]; // lembra a correspondência escolhida à mão
      batch.update(ref('products', p.id), upd);
    });
    await batch.commit();
    registrar('importacao', 'Importou ordem de compra', `Lote ${lote.order_num} · ${somaPI.q} peças`);
    return `Lote ${lote.order_num} criado com ${Object.keys(porProduto).length} itens (${somaPI.q.toLocaleString('pt-BR')} peças, ${fmtUSD(somaPI.v)})${lote.isGhost ? ', desligado (fantasma) até a chegada' : ''}.`;
  };

  const confirmar = async () => {
    setCarregando(true); setErro('');
    try { setFeito(modo === 'erp' ? await gravarERP() : await gravarPI()); limpar(); setModo(null); }
    catch (err) { console.error(err); setErro('Erro ao gravar: ' + (err.message || err)); }
    setCarregando(false); setConfirmando(false);
  };

  // ------------------------------------------------------------------ tela
  const semProdutoERP = linhasERP.filter(l => !l.produto);
  const semProdutoPI = linhasPI.filter(l => !l.produto);
  const th = 'p-2 text-left text-[10px] uppercase font-black text-slate-500';

  return (
    <div className="space-y-4 animate-in fade-in max-w-6xl mx-auto">
      <div className="grid md:grid-cols-2 gap-4">
        <label className={`${cartao} cursor-pointer hover:border-orange-500 transition-colors flex gap-4 items-start`}>
          <FileSpreadsheet size={36} className="text-green-600 shrink-0" />
          <div>
            <p className="text-lg font-black uppercase">Saídas do mês (ERP)</p>
            <p className="text-xs text-slate-500 font-bold mt-1">Junsoft › Estoque › Consultas › Movimentos de Estoque › Imprimir › Exportar › <b>Excel XLS</b>. Use as operações 2, 5, 8, 10, 11, 14 e 15.</p>
            <span className="inline-flex items-center gap-2 mt-3 text-xs font-black uppercase text-orange-500"><Upload size={14} /> Escolher arquivo .xls</span>
          </div>
          <input type="file" accept=".xls,.xlsx" className="hidden" onChange={e => abrirArquivo(e, 'erp')} />
        </label>
        <label className={`${cartao} cursor-pointer hover:border-orange-500 transition-colors flex gap-4 items-start`}>
          <FileText size={36} className="text-red-500 shrink-0" />
          <div>
            <p className="text-lg font-black uppercase">Proforma do fornecedor (PDF)</p>
            <p className="text-xs text-slate-500 font-bold mt-1">Cria um novo lote com as quantidades e os preços em dólar de cada item. Os itens são reconhecidos pelo nome do fornecedor.</p>
            <span className="inline-flex items-center gap-2 mt-3 text-xs font-black uppercase text-orange-500"><Upload size={14} /> Escolher arquivo .pdf</span>
          </div>
          <input type="file" accept=".pdf" className="hidden" onChange={e => abrirArquivo(e, 'pi')} />
        </label>
      </div>

      {carregando && <div className="flex items-center gap-3 text-orange-500 font-black"><Loader2 className="animate-spin" /> Processando...</div>}
      {erro && <div className="p-4 rounded-xl bg-red-500/10 text-red-500 font-black text-sm flex gap-2"><AlertTriangle size={18} /> {erro}</div>}
      {feito && <div className="p-4 rounded-xl bg-green-500/10 text-green-600 font-black text-sm flex gap-2"><Check size={18} /> Gravado! {feito}</div>}

      {erp && (
        <div className={cartao}>
          <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
            <div>
              <p className="text-xs text-slate-500 font-bold">{erp.arquivo} · {erp.totalLancamentos} lançamentos lidos</p>
              <p className="text-xl font-black uppercase">Prévia: saídas de {[...new Set(linhasERP.map(l => `${MESES[l.mes]}/${l.ano}`))].join(', ')}</p>
            </div>
            <button onClick={limpar} className="p-2 text-slate-400 hover:text-red-500"><X /></button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b-2 border-slate-200 dark:border-slate-700">
                <th className={th}>Código</th><th className={th}>Produto</th><th className={th}>Mês</th>
                <th className={th}>Por operação</th><th className={`${th} text-right`}>Valor atual</th><th className={`${th} text-right`}>Novo valor</th>
              </tr></thead>
              <tbody>
                {linhasERP.map((l, k) => (
                  <tr key={k} className={`border-b border-slate-200/50 dark:border-slate-800 ${!l.produto ? 'opacity-50' : ''}`}>
                    <td className="p-2 font-black">{l.cod}</td>
                    <td className="p-2 text-xs">{l.produto ? l.produto.desc : <span className="text-orange-500 font-black">Não está no sistema (será ignorado)</span>}</td>
                    <td className="p-2 text-xs">{MESES[l.mes]}/{String(l.ano).slice(-2)}</td>
                    <td className="p-2 text-[10px] text-slate-500">{Object.entries(l.porOp).map(([op, q]) => `${op} ${OPERACOES_SAIDA[op] || ''}: ${q}`).join(' · ')}{l.foraDoFiltro ? ` · ignorado (outras operações): ${l.foraDoFiltro}` : ''}</td>
                    <td className="p-2 text-right text-slate-500">{l.atual ?? '—'}</td>
                    <td className={`p-2 text-right font-black text-lg ${l.atual && l.atual !== l.total ? 'text-orange-500' : 'text-green-600'}`}>{l.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {linhasERP.some(l => l.atual && l.atual !== l.total) && <p className="mt-3 text-xs font-black text-orange-500">Atenção: em laranja, meses que já tinham um valor diferente. O valor novo substitui o antigo.</p>}
          {semProdutoERP.length > 0 && <p className="mt-2 text-xs font-bold text-slate-500">{semProdutoERP.length} código(s) do relatório não estão cadastrados no sistema e serão ignorados.</p>}
          <BotaoConfirmar n={linhasERP.length - semProdutoERP.length} texto="Gravar saídas" {...{ confirmando, setConfirmando, confirmar, carregando }} />
        </div>
      )}

      {pi && (
        <div className={cartao}>
          <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
            <div>
              <p className="text-xs text-slate-500 font-bold">{pi.arquivo} · {pi.fornecedor}</p>
              <p className="text-xl font-black uppercase">Proforma {pi.inv || '(sem número)'} · {pi.itens.length} linhas · {somaPI.q.toLocaleString('pt-BR')} peças · {fmtUSD(somaPI.v)}</p>
              {bateTotal === true && <p className="text-xs font-black text-green-600">✓ Confere com o TOTAL do PDF</p>}
              {bateTotal === false && <p className="text-xs font-black text-red-500">⚠ A soma lida não bate com o TOTAL do PDF ({pi.totalDeclarado.qtd} peças, {fmtUSD(pi.totalDeclarado.usd)}). Confira antes de gravar.</p>}
              {jaImportada && <p className="text-xs font-black text-red-500">⚠ Esta Proforma já foi importada no lote {jaImportada.order_num}.</p>}
            </div>
            <button onClick={limpar} className="p-2 text-slate-400 hover:text-red-500"><X /></button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <label className="text-[10px] uppercase font-black text-slate-500 flex flex-col gap-1">Nº do lote
              <input value={lote.order_num} onChange={e => setLote({ ...lote, order_num: e.target.value })} className="p-2 rounded-lg border-2 text-sm theme-input" /></label>
            <label className="text-[10px] uppercase font-black text-slate-500 flex flex-col gap-1">Data do pedido
              <input type="date" value={lote.order_date} onChange={e => setLote({ ...lote, order_date: e.target.value })} className="p-2 rounded-lg border-2 text-sm theme-input" /></label>
            <label className="text-[10px] uppercase font-black text-slate-500 flex flex-col gap-1">Cotação do dólar (R$)
              <input value={lote.usd_rate} onChange={e => setLote({ ...lote, usd_rate: e.target.value })} className="p-2 rounded-lg border-2 text-sm theme-input" />
              {parseFloat(lote.usd_rate) > 0 && <span className="normal-case text-blue-500">≈ {fmtBRL(somaPI.v * parseFloat(String(lote.usd_rate).replace(',', '.')))}</span>}</label>
            <label className="text-[10px] uppercase font-black text-slate-500 flex items-center gap-2 mt-5 cursor-pointer">
              <input type="checkbox" checked={lote.isGhost} onChange={e => setLote({ ...lote, isGhost: e.target.checked })} className="w-4 h-4" />
              <Ghost size={14} /> Lançar desligado (a caminho)</label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b-2 border-slate-200 dark:border-slate-700">
                <th className={th}>Item no fornecedor</th><th className={`${th} text-right`}>Qtd</th><th className={`${th} text-right`}>Preço US$</th>
                <th className={th}>Produto no sistema</th><th className={`${th} text-right`}>Preço anterior</th>
              </tr></thead>
              <tbody>
                {linhasPI.map(l => {
                  const ant = l.produto?.price_usd;
                  return (
                    <tr key={l.i} className="border-b border-slate-200/50 dark:border-slate-800">
                      <td className="p-2 font-black text-xs">{l.descricao}</td>
                      <td className="p-2 text-right font-black">{l.qtd}</td>
                      <td className="p-2 text-right">{fmtUSD(l.precoUSD)}</td>
                      <td className="p-2">
                        <select value={l.produto?.id || ''} onChange={e => setEscolhas({ ...escolhas, [l.i]: e.target.value })}
                          className={`w-full p-1.5 rounded-md text-[11px] font-black border-2 theme-select ${!l.produto ? 'border-red-500' : l.manual ? 'border-blue-500' : ''}`}>
                          <option value="">— escolha o produto ({l.auto.como}) —</option>
                          {(l.auto.opcoes || ordenados).map(p => <option key={p.id} value={p.id}>{p.cod} - {p.desc}</option>)}
                        </select>
                      </td>
                      <td className={`p-2 text-right text-xs font-black ${ant && ant !== l.precoUSD ? (l.precoUSD > ant ? 'text-red-500' : 'text-green-600') : 'text-slate-400'}`}>
                        {ant ? `${fmtUSD(ant)}${ant !== l.precoUSD ? ` (${l.precoUSD > ant ? '+' : ''}${(((l.precoUSD / ant) - 1) * 100).toFixed(1)}%)` : ''}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {semProdutoPI.length > 0 && <p className="mt-3 text-xs font-black text-red-500">{semProdutoPI.length} linha(s) sem produto: escolha na lista ou elas ficarão de fora do lote.</p>}
          <p className="mt-2 text-[10px] font-bold text-slate-500">Linhas repetidas do mesmo produto são somadas. Se você escolher um produto à mão, o sistema lembra esse nome do fornecedor para as próximas Proformas.</p>
          <BotaoConfirmar n={linhasPI.length - semProdutoPI.length} texto={`Criar lote ${lote.order_num}`} {...{ confirmando, setConfirmando, confirmar, carregando }} />
        </div>
      )}
    </div>
  );
}

function BotaoConfirmar({ n, texto, confirmando, setConfirmando, confirmar, carregando }) {
  if (!confirmando) return (
    <button disabled={!n} onClick={() => setConfirmando(true)} className="mt-6 w-full py-4 bg-orange-600 disabled:opacity-40 text-white rounded-xl uppercase font-black shadow-lg">{texto} ({n})</button>
  );
  return (
    <div className="mt-6 p-4 rounded-xl border-2 border-orange-500 bg-orange-500/10 flex flex-wrap items-center gap-4">
      <p className="flex-1 text-sm font-black">Confirma gravar no sistema? Faça um backup antes, se ainda não fez hoje.</p>
      <button onClick={() => setConfirmando(false)} className="px-6 py-3 rounded-xl font-black uppercase text-slate-500">Voltar</button>
      <button disabled={carregando} onClick={confirmar} className="px-6 py-3 bg-green-600 text-white rounded-xl font-black uppercase">{carregando ? 'Gravando...' : 'Sim, gravar'}</button>
    </div>
  );
}
