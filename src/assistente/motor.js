// Motor do Assistente VX: entende a pergunta por palavras-chave (sem IA paga) e responde
// com os dados do sistema ou com a base de conhecimento. Só LÊ os dados.
import { CONHECIMENTO } from './conhecimento.js';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_UP = MESES.map(m => m.toUpperCase());
const sa = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const so = (s) => sa(s).replace(/[øφ⌀]/g, 'o').replace(/[^a-z0-9]/g, '');
const tem = (q, ...p) => p.some(x => q.includes(x));
const usd = (v) => v == null ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const brl = (v) => v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => d ? new Date(d + (String(d).length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR') : '—';
const venda = (p, ano, mes) => {
  const v = p?.sales?.[String(ano)];
  if (Array.isArray(v)) return parseInt(v[mes]) || 0;
  if (v && typeof v === 'object') return parseInt(v[String(mes)]) || 0;
  return 0;
};
const PALAVRAS_VAZIAS = new Set(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'e', 'um', 'uma', 'que', 'como', 'para', 'por', 'no', 'na', 'em', 'eu', 'me', 'se', 'qual', 'quais', 'e', 'é', 'ta', 'esta', 'sistema']);
const tokens = (s) => sa(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(t => t && !PALAVRAS_VAZIAS.has(t));

// ------------------------------------------------------------------ entidades
function acharProdutos(pergunta, produtos) {
  const q = sa(pergunta);
  // código do ERP (3 ou 4 dígitos que existam no sistema)
  const cods = [...q.matchAll(/\b(\d{3,5})\b/g)].map(m => m[1]);
  const porCod = produtos.filter(p => cods.includes(String(p.cod)));
  if (porCod.length) return porCod;
  // modelo (ex.: wmrv40-50-71b14, wmrv 40 50 71b14)
  const m = q.match(/wmrv\s*[\d][\w\s\-,.øφ]*/);
  if (m) {
    const alvo = so(m[0].replace(/\s+(cinza|azul)\b.*$/, ''));
    let achados = produtos.filter(p => so(p.desc).includes(alvo) || so(p.supplier_name).includes(alvo));
    // tenta tirar palavras soltas do fim até achar
    let t = alvo;
    while (!achados.length && t.length > 6) { t = t.slice(0, -1); achados = produtos.filter(p => so(p.desc).includes(t)); }
    if (achados.length) {
      // modelo exato (só redutoras): "WMRV40-50-71B14" ≠ "WMRV40-50-71B14-Ø30"
      const modelo = (p) => so(((String(p.supplier_name || '') || (String(p.desc).match(/WMRV[\w\-,.ØΦφ]+/i) || [''])[0]))).replace(/cinza$/, '');
      const exato = achados.filter(p => /^REDUTORA/i.test(p.desc) && modelo(p) === alvo);
      if (exato.length) return exato;
      const redutoras = achados.filter(p => /^REDUTORA/i.test(p.desc));
      return redutoras.length ? redutoras : achados;
    }
  }
  // motor / flange / inversor por descrição
  const pal = tokens(pergunta).filter(t => t.length >= 3 || /^\d{2}$/.test(t));
  if (tem(q, 'motor', 'flange', 'inversor', 'capa', 'cover')) {
    const base = produtos.filter(p => tem(sa(p.desc), ...['motor', 'flange', 'inversor', 'cover'].filter(k => q.includes(k === 'cover' ? 'capa' : k) || q.includes(k))));
    const fino = base.filter(p => pal.filter(t => !['motor', 'flange', 'inversor', 'capa'].includes(t)).every(t => sa(p.desc).replace(/\s/g, '').includes(t)));
    return fino.length ? fino : [];
  }
  return [];
}

function acharMes(pergunta, periodos) {
  const q = sa(pergunta);
  const m = q.match(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:\/|de|-)?\s*(\d{2,4})?\b/);
  const ano = q.match(/\b(20\d{2})\b/);
  if (m) {
    let a = m[2] ? (m[2].length === 2 ? '20' + m[2] : m[2]) : null;
    if (!a) { const ult = [...periodos].reverse().find(p => p.month === MESES.indexOf(m[1])); a = ult ? String(ult.year) : String(new Date().getFullYear()); }
    return { mes: MESES.indexOf(m[1]), ano: a };
  }
  if (ano) return { mes: null, ano: ano[1] };
  if (tem(q, 'ultimo mes', 'mes passado')) { const u = periodos.filter(p => !p.isGhost).slice(-1)[0]; if (u) return { mes: u.month, ano: String(u.year) }; }
  return null;
}

// ------------------------------------------------------------------ cálculos
function transitoDe(p, lotes) {
  return lotes.filter(o => o.isGhost && (parseInt(p.purchases_map?.[o.id]) || 0) > 0)
    .map(o => ({ lote: o, qtd: parseInt(p.purchases_map[o.id]) || 0 }));
}
function reposicaoDe(p, lotes, prazo) {
  const tr = transitoDe(p, lotes).reduce((s, x) => s + x.qtd, 0);
  const media = (p.s6m?.units || 0) / 6;
  if (media <= 0) return { media, tr, cob: null };
  const cob = Math.max(0, p.stock + tr) / media;
  const ruptura = new Date(Date.now() + cob * 30.4 * 86400000);
  const pedirAte = new Date(ruptura.getTime() - prazo.recente * 86400000);
  return { media, tr, cob, ruptura, pedirAte, dias: Math.round((pedirAte - Date.now()) / 86400000) };
}
const fmtPedir = (r) => r.cob === null ? 'sem giro nos últimos 6 meses' : r.dias <= 0 ? `**atrasado ${-r.dias} dias** (era até ${r.pedirAte.toLocaleDateString('pt-BR')})` : `até **${r.pedirAte.toLocaleDateString('pt-BR')}** (faltam ${r.dias} dias)`;

// ------------------------------------------------------------------ respostas sobre produto
function respostaProduto(p, q, ctx, mesInfo) {
  const { lotes, periodos, prazo, abc } = ctx;
  const nome = `**${p.cod} – ${p.desc}**`;
  const rep = reposicaoDe(p, lotes, prazo);
  const tr = transitoDe(p, lotes);

  if (tem(q, 'vindo', 'caminho', 'transito', 'chegando', 'chega', 'proforma', 'pedido aberto', 'vem ')) {
    if (!tr.length) return { texto: `${nome}: **não há nada a caminho** no sistema (nenhum lote desligado com esse item). Saldo atual: ${p.stock}.${rep.cob !== null ? ` Pedir ${fmtPedir(rep)}.` : ''}` };
    return {
      texto: `${nome}: **sim, está vindo**: ${tr.reduce((s, x) => s + x.qtd, 0)} peças. Saldo atual: ${p.stock}.${rep.cob !== null ? ` Com o que vem, dura até ${rep.ruptura.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}.` : ''}`,
      tabela: { cab: ['Lote', 'Proforma', 'Data do pedido', 'Qtd', 'Preço US$'], linhas: tr.map(x => [x.lote.order_num, x.lote.supplier_ref || '—', dataBR(x.lote.order_date), x.qtd, usd(p.price_history?.[x.lote.id] ?? null)]) }
    };
  }
  if (tem(q, 'vend', 'saida', 'saiu', 'giro', 'consumo')) {
    if (mesInfo?.mes != null) {
      const v = venda(p, mesInfo.ano, mesInfo.mes);
      const existe = periodos.some(x => x.month === mesInfo.mes && String(x.year) === String(mesInfo.ano));
      return { texto: existe ? `${nome} teve **${v} saídas** em ${MESES_UP[mesInfo.mes]}/${mesInfo.ano}.` : `O mês ${MESES_UP[mesInfo.mes]}/${mesInfo.ano} ainda **não foi lançado** no sistema. Importe o relatório do ERP em Importar Relatórios.` };
    }
    const anos = mesInfo?.ano ? [mesInfo.ano] : null;
    const ps = periodos.filter(x => !x.isGhost && (!anos || anos.includes(String(x.year)))).slice(-12);
    const total = ps.reduce((s, x) => s + venda(p, x.year, x.month), 0);
    return {
      texto: `${nome}: **${total} saídas** em ${anos ? anos[0] : 'os últimos ' + ps.length + ' meses lançados'}. Média recente: ${rep.media.toFixed(1)}/mês.`,
      tabela: { cab: ps.map(x => `${MESES_UP[x.month]}/${String(x.year).slice(-2)}`), linhas: [ps.map(x => venda(p, x.year, x.month))] }
    };
  }
  if (tem(q, 'preco', 'custo', 'usd', 'dolar', 'quanto custa', 'valor')) {
    const hist = lotes.filter(o => p.price_history?.[o.id] != null).sort((a, b) => String(a.order_date).localeCompare(String(b.order_date)));
    if (!p.price_usd) {
      const est = ctx.precoGrupo?.[p.groupId];
      return { texto: `${nome} ainda **não tem preço próprio em dólar**.${est ? ` Pela média do grupo ${p.groupInfo?.name || ''}, fica em cerca de **${usd(est)}** (estimado: itens da mesma linha costumam ter o mesmo preço).` : ''} O preço real entra ao importar uma Proforma ou pode ser digitado em Cadastrar Itens.` };
    }
    const brlHoje = ctx.cotacao?.valor ? ` ≈ ${brl(p.price_usd * ctx.cotacao.valor)} no dólar de hoje` : '';
    return { texto: `${nome}: último preço **${usd(p.price_usd)}** por peça (FOB)${brlHoje}.`, tabela: hist.length ? { cab: ['Lote', 'Data', 'Preço US$'], linhas: hist.map(o => [o.order_num, dataBR(o.order_date), usd(p.price_history[o.id])]) } : null };
  }
  if (tem(q, 'lote', 'compr', 'historico de compra', 'quantas vieram', 'quanto veio')) {
    const ls = lotes.filter(o => (parseInt(p.purchases_map?.[o.id]) || 0) > 0).sort((a, b) => String(a.order_date).localeCompare(String(b.order_date)));
    return { texto: `${nome}: comprado em **${ls.length} lotes**, total ${p.totalPurchases} peças nos lotes ligados.`, tabela: { cab: ['Lote', 'Pedido', 'Chegada', 'Qtd', 'Situação'], linhas: ls.map(o => [o.order_num, dataBR(o.order_date), dataBR(o.arrival_date), p.purchases_map[o.id], o.isGhost ? 'a caminho' : 'ligado']) } };
  }
  if (tem(q, 'pedir', 'repor', 'reposicao', 'comprar', 'acabar', 'acaba', 'falta', 'ruptura', 'dura')) {
    return { texto: `${nome}: saldo ${p.stock}${rep.tr ? ` + ${rep.tr} a caminho` : ''}, média ${rep.media.toFixed(1)}/mês. ${rep.cob === null ? 'Sem saídas nos últimos 6 meses.' : `Dura cerca de **${rep.cob.toFixed(1)} meses** (até ${rep.ruptura.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}). Pedir ${fmtPedir(rep)}, considerando ${prazo.recente} dias de prazo.`}` };
  }
  // resumo geral do item
  return {
    texto: `${nome} (grupo ${p.groupInfo?.name || '—'}, curva **${abc[p.id] || 'C'}**)`,
    tabela: {
      cab: ['Saldo', 'A caminho', 'Média/mês (6m)', 'Cobertura', 'Pedir até', 'Preço US$'],
      linhas: [[p.stock, rep.tr || '—', rep.media.toFixed(1), rep.cob === null ? 'sem giro' : `${rep.cob.toFixed(1)} meses`, rep.cob === null ? '—' : rep.dias <= 0 ? `atrasado ${-rep.dias}d` : rep.pedirAte.toLocaleDateString('pt-BR'), usd(p.price_usd ?? null)]]
    }
  };
}

// ------------------------------------------------------------------ base de conhecimento
function melhorFAQ(pergunta, base) {
  const qt = new Set(tokens(pergunta));
  if (!qt.size) return null;
  let melhor = null, nota = 0;
  for (const item of base) {
    for (const ex of item.perguntas) {
      const et = new Set(tokens(ex));
      const inter = [...qt].filter(t => et.has(t) || [...et].some(e => e.length > 4 && t.length > 4 && (e.startsWith(t.slice(0, 5)) || t.startsWith(e.slice(0, 5))))).length;
      const n = inter / Math.max(et.size, 1) * 0.7 + inter / qt.size * 0.3;
      if (n > nota) { nota = n; melhor = item; }
    }
  }
  return nota >= 0.45 ? { item: melhor, nota } : null;
}

// ------------------------------------------------------------------ ponto de entrada
export function responder(pergunta, ctx) {
  const q = sa(pergunta);
  const base = [...(ctx.faqExtra || []), ...CONHECIMENTO];
  const { produtos, lotes, prazo } = ctx;
  if (!q.trim()) return { texto: 'Digite uma pergunta.' };

  // perguntas de "como fazer" vão direto para a base de conhecimento
  const comoFazer = /^(como|o que e|o que significa|para que|por que|porque|onde)/.test(q.trim()) && !/\b\d{3,5}\b|wmrv/.test(q);
  if (comoFazer) { const f = melhorFAQ(pergunta, base); if (f) return { texto: f.item.resposta, fonte: f.item.id }; }

  const achados = acharProdutos(pergunta, produtos);
  const mesInfo = acharMes(pergunta, ctx.periodos);
  if (achados.length === 1) return respostaProduto(achados[0], q, ctx, mesInfo);
  if (achados.length > 1 && achados.length <= 25) {
    return {
      texto: `Encontrei **${achados.length} itens**. Qual deles? (ou pergunte pelo código)`,
      tabela: { cab: ['Código', 'Descrição', 'Saldo'], linhas: achados.map(p => [p.cod, p.desc, p.stock]) },
      sugestoes: achados.slice(0, 4).map(p => `${p.cod} ${tem(q, 'vindo', 'caminho') ? 'está vindo?' : ''}`.trim())
    };
  }

  // perguntas gerais com dados
  if (tem(q, 'dolar', 'cotacao') && !tem(q, 'lote', 'estoque')) {
    return ctx.cotacao?.valor ? { texto: `Dólar comercial agora: **${brl(ctx.cotacao.valor)}**${ctx.cotacao.variacao != null ? ` (${ctx.cotacao.variacao >= 0 ? '+' : ''}${ctx.cotacao.variacao.toFixed(2)}% hoje)` : ''}. Fonte: ${ctx.cotacao.fonte}.` } : { texto: 'Não consegui buscar a cotação agora (sem internet?).' };
  }
  if (tem(q, 'prazo', 'lead time', 'demora', 'tempo de chegada', 'quanto tempo')) {
    return { texto: `Prazo China → chegada: **${prazo.recente} dias** (mediana de ${prazo.lotes.length} lotes; média ${prazo.geral} dias).${prazo.ignorados.length ? ` Ignorei ${prazo.ignorados.map(l => `lote ${l.num} (${l.dias} dias)`).join(', ')}: menos de 30 dias, provável data errada.` : ''}`, tabela: { cab: ['Lote', 'Pedido', 'Dias até chegar'], linhas: prazo.lotes.map(l => [l.num, dataBR(l.data), l.dias]) } };
  }
  if (tem(q, 'caminho', 'transito', 'vindo', 'chegando', 'em aberto')) {
    const fant = lotes.filter(o => o.isGhost);
    if (!fant.length) return { texto: 'Não há lotes a caminho (nenhum lote desligado/fantasma).' };
    return { texto: `**${fant.length} lote(s) a caminho** (desligados):`, tabela: { cab: ['Lote', 'Proforma', 'Pedido', 'Peças', 'US$'], linhas: fant.map(o => [o.order_num, o.supplier_ref || '—', dataBR(o.order_date), produtos.reduce((s, p) => s + (parseInt(p.purchases_map?.[o.id]) || 0), 0), o.total_usd ? usd(o.total_usd) : '—']) } };
  }
  if (tem(q, 'pedir', 'repor', 'reposicao', 'comprar', 'falta', 'faltar', 'acabar', 'ruptura', 'atrasad', 'urgente', 'critico')) {
    const lista = produtos.map(p => ({ p, r: reposicaoDe(p, lotes, prazo) })).filter(x => x.r.cob !== null && x.r.dias <= 60).sort((a, b) => a.r.dias - b.r.dias);
    if (!lista.length) return { texto: `Nada precisa ser pedido nos próximos 60 dias (prazo considerado: ${prazo.recente} dias).` };
    const atr = lista.filter(x => x.r.dias <= 0).length;
    return { texto: `**${atr} atrasado(s)** e **${lista.length - atr}** para pedir nos próximos 60 dias (prazo de ${prazo.recente} dias, ritmo dos últimos 6 meses, já contando o que está a caminho):`, tabela: { cab: ['Código', 'Item', 'Saldo', 'A caminho', 'Pedir até'], linhas: lista.map(x => [x.p.cod, x.p.desc, x.p.stock, x.r.tr || '—', x.r.dias <= 0 ? `atrasado ${-x.r.dias}d` : x.r.pedirAte.toLocaleDateString('pt-BR')]) } };
  }
  if (tem(q, 'mais vend', 'top', 'carro chefe', 'carro-chefe', 'campe', 'curva a', 'classe a', 'melhores')) {
    const top = [...produtos].sort((a, b) => (b.s12m?.units || 0) - (a.s12m?.units || 0)).slice(0, 10);
    return { texto: '**Top 10** em saídas nos últimos 12 meses lançados:', tabela: { cab: ['#', 'Código', 'Item', 'Saídas 12m', 'ABC'], linhas: top.map((p, i) => [i + 1, p.cod, p.desc, p.s12m?.units || 0, ctx.abc[p.id]]) } };
  }
  if (tem(q, 'parado', 'sem giro', 'encalhad', 'nao vende', 'inativo')) {
    const par = produtos.filter(p => (p.s6m?.units || 0) === 0 && p.stock > 0).sort((a, b) => b.stock - a.stock);
    return { texto: `**${par.length} item(ns) sem saída nos últimos 6 meses** e com estoque:`, tabela: { cab: ['Código', 'Item', 'Saldo'], linhas: par.map(p => [p.cod, p.desc, p.stock]) } };
  }
  if (tem(q, 'negativ')) {
    const neg = produtos.filter(p => p.stock < 0);
    return { texto: neg.length ? `**${neg.length} item(ns) com saldo negativo** (saiu mais do que foi comprado nos lotes ligados):` : 'Nenhum item com saldo negativo.', tabela: neg.length ? { cab: ['Código', 'Item', 'Saldo'], linhas: neg.map(p => [p.cod, p.desc, p.stock]) } : null };
  }
  if (tem(q, 'vend', 'saida', 'saiu') && mesInfo) {
    const ps = mesInfo.mes != null ? [{ month: mesInfo.mes, year: mesInfo.ano }] : ctx.periodos.filter(p => String(p.year) === String(mesInfo.ano) && !p.isGhost);
    const total = produtos.reduce((s, p) => s + ps.reduce((t, x) => t + venda(p, x.year, x.month), 0), 0);
    return { texto: `Total de saídas dos importados em ${mesInfo.mes != null ? `${MESES_UP[mesInfo.mes]}/${mesInfo.ano}` : mesInfo.ano}: **${total.toLocaleString('pt-BR')} peças**.` };
  }
  if (tem(q, 'estoque total', 'quanto tem em estoque', 'estoque geral', 'saldo total', 'quanto vale', 'valor do estoque', 'valor em estoque', 'estoque em dolar')) {
    const tot = produtos.reduce((s, p) => s + Math.max(0, p.stock), 0);
    let real = 0, est = 0;
    produtos.forEach(p => { if (p.stock <= 0) return; if (p.price_usd) real += p.price_usd * p.stock; else if (ctx.precoGrupo?.[p.groupId]) est += ctx.precoGrupo[p.groupId] * p.stock; });
    const val = real + est;
    return { texto: `Estoque total dos importados: **${tot.toLocaleString('pt-BR')} peças**${val ? `, cerca de **${usd(val)}**${ctx.cotacao?.valor ? ` (≈ ${brl(val * ctx.cotacao.valor)})` : ''}` : ''}.${est ? ` Desse valor, ${usd(est)} é **estimado** pela média do grupo (itens que ainda não têm preço próprio).` : ''}` };
  }

  const f = melhorFAQ(pergunta, base);
  if (f) return { texto: f.item.resposta, fonte: f.item.id };
  return {
    texto: 'Ainda **não sei responder** isso. Respondo só sobre o sistema e os seus dados. Tente com o código do item (ex.: 4104) ou um dos exemplos abaixo. Se quiser, clique em **Ensinar** para eu guardar essa resposta.',
    naoEntendeu: true,
    sugestoes: ['o que preciso pedir?', 'o que está a caminho?', 'mais vendidos', 'como importar a proforma?']
  };
}
