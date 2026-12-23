// Backup do sistema: baixa DOIS arquivos.
// 1) JSON  = cópia exata do banco (para restaurar em caso de perda total)
// 2) Excel = versão visual para consulta
// Só LÊ o banco. Nada é gravado no Firebase.
import { db, appId, collection, getDocs } from './db';

const COLECOES = ['products', 'groups', 'purchaseOrders', 'salesPeriods', 'savedOrders', 'userSettings', 'assistenteFAQ'];
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const CHAVE_ULTIMO = 'varivebox-ultimo-backup';

export function ultimoBackup() {
  try { return localStorage.getItem(CHAVE_ULTIMO); } catch { return null; }
}

const COLECOES_SOMA = ['itens', 'pedidos', 'contagens', 'reajustes', 'config'];
async function lerArea(area, colecoes) {
  const r = {};
  for (const c of colecoes) {
    const snap = await getDocs(collection(db, 'artifacts', area, 'public', 'data', c));
    r[c] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  return r;
}
async function lerTudo(areas) {
  const dados = areas.importacao ? await lerArea(appId, COLECOES) : Object.fromEntries(COLECOES.map(c => [c, []]));
  const b = { exportadoEm: new Date().toISOString(), appId, dados };
  if (areas.soma) b.soma = await lerArea('compras-soma', COLECOES_SOMA);
  return b;
}

function baixar(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const venda = (p, ano, mes) => {
  const v = p?.sales?.[String(ano)];
  if (Array.isArray(v)) return parseInt(v[mes]) || 0;
  if (v && typeof v === 'object') return parseInt(v[String(mes)]) || 0;
  return 0;
};

async function montarExcel(b) {
  const { default: ExcelJS } = await import('exceljs');
  const d = b.dados;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'VX Import';
  const grupos = Object.fromEntries(d.groups.map(g => [g.id, g.name]));
  const prods = [...d.products].sort((a, c) => (a.sortOrder || 0) - (c.sortOrder || 0));
  const lotes = [...d.purchaseOrders].sort((a, c) => (parseInt(a.order_num) || 0) - (parseInt(c.order_num) || 0));
  const lotesAtivos = new Set(lotes.filter(o => !o.isGhost).map(o => o.id));
  const periodos = [...d.salesPeriods].sort((a, c) => (parseInt(a.year) - parseInt(c.year)) || (a.month - c.month));
  const periodosAtivos = periodos.filter(p => !p.isGhost);
  const fant = (x) => x.isGhost ? ' (desligado)' : '';

  const aba = (nome, cab, linhas, larguras = {}) => {
    const ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', ySplit: 1, xSplit: cab.length > 6 ? 2 : 0 }] });
    ws.addRow(cab);
    linhas.forEach(l => ws.addRow(l));
    const h = ws.getRow(1);
    h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    cab.forEach((t, i) => { ws.getColumn(i + 1).width = larguras[i + 1] || Math.max(10, Math.min(45, String(t).length + 3)); });
    return ws;
  };

  const sobre = wb.addWorksheet('Sobre');
  [
    ['Backup do sistema VX Import (Varivebox)'],
    ['Exportado em', new Date(b.exportadoEm).toLocaleString('pt-BR')],
    ['Produtos', prods.length], ['Lotes', lotes.length], ['Meses lançados', periodos.length],
    ['Grupos', d.groups.length], ['Listas salvas', d.savedOrders.length],
    [],
    ['O arquivo .json baixado junto é a cópia exata do banco e serve para restaurar o sistema.'],
    ['Esta planilha é para consulta. Lotes e meses desligados (fantasma) não entram nos totais, igual ao sistema.']
  ].forEach(l => sobre.addRow(l));
  sobre.getCell('A1').font = { bold: true, size: 14 };
  sobre.getColumn(1).width = 24; sobre.getColumn(2).width = 28;

  aba('Resumo', ['Código ERP', 'Descrição', 'Grupo', 'Preço USD (último)', 'Total comprado', 'Total saídas', 'Saldo'],
    prods.map(p => {
      const comp = Object.entries(p.purchases_map || {}).reduce((s, [o, q]) => s + (lotesAtivos.has(o) ? (parseInt(q) || 0) : 0), 0);
      const vend = periodosAtivos.reduce((s, pr) => s + venda(p, pr.year, pr.month), 0);
      return [p.cod, p.desc, grupos[p.groupId] || 'Sem grupo', p.price_usd ?? null, comp, vend, comp - vend];
    }), { 2: 45 });

  aba('Saídas por mês', ['Código ERP', 'Descrição', ...periodos.map(p => `${MESES[p.month]}/${String(p.year).slice(-2)}${fant(p)}`)],
    prods.map(p => [p.cod, p.desc, ...periodos.map(pr => venda(p, pr.year, pr.month))]), { 2: 45 });

  aba('Compras por lote', ['Código ERP', 'Descrição', ...lotes.map(o => `Lote ${o.order_num}${fant(o)}`)],
    prods.map(p => [p.cod, p.desc, ...lotes.map(o => parseInt(p.purchases_map?.[o.id]) || 0)]), { 2: 45 });

  aba('Lotes', ['Lote', 'Data do pedido', 'Data de chegada', 'NF', 'Situação', 'Total de peças', 'Cotação USD', 'ID interno'],
    lotes.map(o => [o.order_num, o.order_date, o.arrival_date, o.invoice, o.isGhost ? 'Desligado (fantasma)' : 'Ligado',
      prods.reduce((s, p) => s + (parseInt(p.purchases_map?.[o.id]) || 0), 0), o.usd_rate ?? null, o.id]), { 8: 24 });

  aba('Meses lançados', ['Mês', 'Ano', 'Situação'],
    periodos.map(p => [MESES[p.month], p.year, p.isGhost ? 'Desligado (fantasma)' : 'Ligado']));

  aba('Grupos', ['Grupo', 'Cor'], d.groups.map(g => [g.name, g.color]));

  const porId = Object.fromEntries(prods.map(p => [p.id, p]));
  aba('Listas salvas', ['Lista', 'Código ERP', 'Descrição', 'Quantidade'],
    d.savedOrders.flatMap(l => (l.items || []).map(i => [l.name, porId[i.productId]?.cod || '?', porId[i.productId]?.desc || i.productId, parseInt(i.qty) || 0])),
    { 1: 28, 3: 45 });

  if (b.soma) {
    const it = [...b.soma.itens].sort((x, y) => x.ordem - y.ordem), pd = [...b.soma.pedidos].sort((x, y) => x.data.localeCompare(y.data)), ct = [...b.soma.contagens].sort((x, y) => x.data.localeCompare(y.data));
    aba('SOMA pedidos', ['Código', 'Item', 'Peças por caixa', ...pd.map(p => `${p.data}${p.status === 'recebido' ? '' : ` (${p.status})`}`)], it.map(i => [i.cod, i.nome, i.lote, ...pd.map(p => p.itens?.[i.id]?.q || 0)]), { 2: 45 });
    aba('SOMA preços', ['Código', 'Item', ...pd.map(p => p.data)], it.map(i => [i.cod, i.nome, ...pd.map(p => p.itens?.[i.id]?.p ?? null)]), { 2: 45 });
    aba('SOMA contagens', ['Código', 'Item', ...ct.map(c => c.data)], it.map(i => [i.cod, i.nome, ...ct.map(c => c.itens?.[i.id]?.q ?? null)]), { 2: 45 });
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// tipo: 'json' (restauração), 'excel' (consulta) ou 'ambos'
// areas: setores a que a pessoa tem acesso
export async function fazerBackup(tipo = 'ambos', areas = { importacao: true }) {
  const b = await lerTudo(areas);
  const carimbo = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', 'h');
  if (tipo !== 'excel') baixar(new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' }), `varivebox_backup_${carimbo}.json`);
  if (tipo !== 'json') baixar(await montarExcel(b), `varivebox_backup_${carimbo}.xlsx`);
  try { localStorage.setItem(CHAVE_ULTIMO, b.exportadoEm); } catch { /* sem armazenamento */ }
  return b;
}
