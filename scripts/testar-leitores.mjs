// Testa os leitores com os arquivos reais da pasta do projeto (node scripts/testar-leitores.mjs)
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { interpretarProforma, encontrarProduto } from '../src/importadores.js';

const raiz = '../';
// --- ERP: reaproveita a função de leitura sem o import dinâmico
const { lerRelatorioERP } = await import('../src/importadores.js');
const r = lerRelatorioERP(readFileSync(raiz + 'relatorios-erp/CEQ005_524542.Xls'));
console.log('ERP:', r.totalLancamentos, 'lançamentos', r.meses, r.avisos);
for (const x of r.resumo) console.log(' ', x.cod, x.desc, `${x.mes + 1}/${x.ano}`, 'saídas', x.total, JSON.stringify(x.porOp));

// --- Proforma
const pdf = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(raiz + 'ordens-compra/PI-WMWLC2603 2026.10.6.pdf')) }).promise;
const linhas = [];
for (let n = 1; n <= pdf.numPages; n++) {
  const tc = await (await pdf.getPage(n)).getTextContent();
  const g = [];
  for (const it of tc.items) { if (!it.str.trim()) continue; const y = it.transform[5]; let k = g.find(k => Math.abs(k.y - y) < 3); if (!k) g.push(k = { y, i: [] }); k.i.push({ x: it.transform[4], s: it.str.trim() }); }
  g.sort((a, b) => b.y - a.y).forEach(k => linhas.push(k.i.sort((a, b) => a.x - b.x).map(i => i.s).join(' ')));
}
const pi = interpretarProforma(linhas);
console.log('\nPI:', pi.inv, pi.data, pi.fornecedor, 'itens', pi.itens.length, 'total declarado', pi.totalDeclarado);
const somaQ = pi.itens.reduce((s, i) => s + i.qtd, 0), somaV = pi.itens.reduce((s, i) => s + i.totalUSD, 0);
console.log('soma lida:', somaQ, somaV.toFixed(2));
const produtos = JSON.parse(readFileSync(raiz + 'backups/backup_2026-12-05.json', 'utf8')).dados.products;
let ok = 0;
for (const it of pi.itens) {
  const m = encontrarProduto(it, produtos);
  if (m.produto) ok++;
  console.log(' ', it.descricao.padEnd(46), String(it.qtd).padStart(5), it.precoUSD, '→', m.produto ? `${m.produto.cod} ${m.produto.desc}` : `?? (${m.como})`);
}
console.log('casados', ok, 'de', pi.itens.length);
