// Testa o Assistente VX com os dados do backup (node scripts/testar-assistente.mjs)
import { readFileSync } from 'node:fs';
import { responder } from '../src/assistente/motor.js';
const d = JSON.parse(readFileSync('../backups/backup_2026-12-05.json', 'utf8')).dados;
const ativos = new Set(d.purchaseOrders.filter(o => !o.isGhost).map(o => o.id));
const per = [...d.salesPeriods].sort((a, b) => (a.year - b.year) || (a.month - b.month));
const perA = per.filter(p => !p.isGhost);
const v = (p, y, m) => parseInt(p.sales?.[y]?.[m]) || 0;
const g = Object.fromEntries(d.groups.map(x => [x.id, x]));
const produtos = d.products.map(p => {
  const comp = Object.entries(p.purchases_map || {}).reduce((s, [o, q]) => s + (ativos.has(o) ? +q || 0 : 0), 0);
  const vend = perA.reduce((s, x) => s + v(p, x.year, x.month), 0);
  const win = n => ({ units: perA.slice(-n).reduce((s, x) => s + v(p, x.year, x.month), 0) });
  return { ...p, totalPurchases: comp, totalSales: vend, stock: comp - vend, s6m: win(6), s12m: win(12), groupInfo: g[p.groupId] };
});
// simula a Proforma WMWLC2603 a caminho (lote 14 fantasma) para testar "está vindo"
d.purchaseOrders.push({ id: 'order-teste', order_num: '14', order_date: '2026-10-06', isGhost: true, supplier_ref: 'WMWLC2603', total_usd: 78771.5 });
produtos.find(p => p.cod === '4104').purchases_map['order-teste'] = 150;
produtos.find(p => p.cod === '4104').price_usd = 17.96;
produtos.find(p => p.cod === '4104').price_history = { 'order-teste': 17.96 };
const ctx = { produtos, lotes: d.purchaseOrders, periodos: per, prazo: { recente: 105, geral: 107, lotes: [{ num: '13', data: '2026-06-06', dias: 101 }], ignorados: [{ num: '10', dias: 7 }] }, abc: {}, cotacao: { valor: 5.68, variacao: 0.2, fonte: 'teste' } };
const perguntas = process.argv.slice(2).length ? process.argv.slice(2) : [
  'o wmrv40-50-71b14 está vindo?', '4104 está vindo?', 'saldo do 3804', 'quanto vendeu o 3804 em out/26?', 'vendas do 3804 em 2025',
  'preço do 4104', 'quando pedir o 2909?', 'o que preciso pedir?', 'o que está a caminho?', 'mais vendidos', 'itens parados',
  'saldo negativo', 'prazo da china', 'dólar hoje', 'como importar a proforma?', 'o que é fantasma?', 'como fazer backup',
  'quais operações usar no erp', 'motor 1cv', 'flange 40', 'wmrv50', 'qual a capital da frança?', 'quanto vendemos em set/26?', 'o que é curva abc'
];
for (const q of perguntas) {
  const r = responder(q, ctx);
  console.log('\n> ' + q + '\n  ' + r.texto.replace(/\n/g, ' ').slice(0, 230) + (r.tabela ? `  [tabela ${r.tabela.linhas.length}x${r.tabela.cab.length}: ${JSON.stringify(r.tabela.linhas[0]).slice(0, 90)}]` : ''));
}
