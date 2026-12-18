// Leitores de arquivos: relatório de movimentos do ERP Junsoft (.xls) e Proforma Invoice do fornecedor (.pdf).
// Só leem o arquivo e devolvem os dados. Quem grava é a tela de importação, depois da confirmação.
import * as XLSX from 'xlsx';

// ---------------------------------------------------------------------------
// ERP Junsoft – "Relatório de Lançamentos Avulsos" (CEQ005) exportado em Excel XLS
// ---------------------------------------------------------------------------
// As colunas do cabeçalho não batem com as dos dados (células mescladas), então cada
// linha é lida pelo padrão: ... Cód.Operação, Operação, E/S, Quantidade, Vl.Total.
export const OPERACOES_SAIDA = {
  2: 'Venda de mercadorias', 8: 'Saída por produção', 5: 'Transferência', 10: 'Acerto de estoque',
  11: 'Perda de produção', 14: 'Bonificação/doação/brinde', 15: 'Ajuste por perda de produção'
};

const serialParaData = (n) => new Date(Math.round((n - 25569) * 86400000));

export function lerRelatorioERP(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const linhas = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  let prod = null;
  const lanc = [], avisos = [];
  linhas.forEach((row, r) => {
    const cel = row.filter(x => x !== '' && x !== null);
    if (!cel.length) return;
    if (cel.length === 4 && typeof cel[0] === 'number' && typeof cel[1] === 'number') {
      prod = { cod: String(cel[1]), desc: String(cel[2]).trim() }; return;
    }
    if (!prod || typeof cel[0] !== 'string' || cel.length < 6 || typeof cel[1] !== 'number') return;
    let i = -1;
    cel.forEach((x, k) => { if (x === 'S' || x === 'E') i = k; });
    if (i < 2) return;
    const op = parseInt(cel[i - 2]), qtd = parseFloat(cel[i + 1]), valor = parseFloat(cel[i + 2]) || 0;
    if (isNaN(op) || isNaN(qtd)) { avisos.push(`Linha ${r + 1} não entendida`); return; }
    lanc.push({ ...prod, data: serialParaData(cel[1]), op, operacao: String(cel[i - 1]), es: cel[i], qtd, valor });
  });
  // soma por produto e mês
  const mapa = new Map();
  for (const l of lanc) {
    const ano = l.data.getUTCFullYear(), mes = l.data.getUTCMonth();
    const k = `${l.cod}|${ano}|${mes}`;
    if (!mapa.has(k)) mapa.set(k, { cod: l.cod, desc: l.desc, ano, mes, total: 0, porOp: {}, valor: 0, lancamentos: 0, entradas: 0, foraDoFiltro: 0 });
    const t = mapa.get(k);
    t.lancamentos++;
    if (l.es !== 'S') { t.entradas++; continue; }
    if (!OPERACOES_SAIDA[l.op]) { t.foraDoFiltro += l.qtd; continue; }
    t.total += l.qtd; t.valor += l.valor; t.porOp[l.op] = (t.porOp[l.op] || 0) + l.qtd;
  }
  const resumo = [...mapa.values()];
  const meses = [...new Set(resumo.map(x => `${x.ano}-${x.mes}`))];
  return { resumo, meses, totalLancamentos: lanc.length, avisos };
}

// ---------------------------------------------------------------------------
// Proforma Invoice (PDF) do fornecedor chinês
// ---------------------------------------------------------------------------
async function textoPorLinhas(arrayBuffer) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const linhas = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const tc = await page.getTextContent();
    const grupos = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5], x = it.transform[4];
      let g = grupos.find(g => Math.abs(g.y - y) < 3);
      if (!g) { g = { y, itens: [] }; grupos.push(g); }
      g.itens.push({ x, s: it.str.trim() });
    }
    grupos.sort((a, b) => b.y - a.y).forEach(g => linhas.push(g.itens.sort((a, b) => a.x - b.x).map(i => i.s).join(' ')));
  }
  return linhas;
}

const MESES_EN = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const num = (s) => parseFloat(String(s).replace(/[$,\s]/g, ''));

export function interpretarProforma(linhas) {
  const texto = linhas.join('\n');
  const inv = (texto.match(/INV\.?\s*NO\.?\s*:?\s*([A-Z0-9\-]+)/i) || [])[1] || '';
  const fornecedor = (linhas.find(l => /CO\.?,?\s*LTD/i.test(l)) || '').trim();
  let data = '';
  const md = texto.match(/DATE\s*:?\s*([A-Za-z]{3})[a-z]*\.?\s*(\d{1,2})(?:st|nd|rd|th)?\.?,?\s*(\d{4})/i);
  if (md && MESES_EN[md[1].toLowerCase()] !== undefined) {
    const d = new Date(Date.UTC(parseInt(md[3]), MESES_EN[md[1].toLowerCase()], parseInt(md[2])));
    data = d.toISOString().slice(0, 10);
  }
  // A cor (Grey/Blue) não é lida: no PDF o rótulo fica no meio do bloco e não indica a linha.
  // Quando um modelo existe em mais de uma cor no sistema, a tela pede para escolher.
  const itens = [];
  let totalDeclarado = null;
  for (const l of linhas) {
    const lt = l.trim();
    const mt = lt.match(/^TOTAL\s+([\d,]+)\s+\$([\d,]+\.\d{2})/i);
    if (mt) { totalDeclarado = { qtd: num(mt[1]), usd: num(mt[2]) }; continue; }
    // "<marca opcional> DESCRIÇÃO  QTD  $PREÇO  $TOTAL"
    const m = lt.match(/^(?:(Grey|Gray|Blue)\s+)?(.+?)\s+(\d[\d,]*)\s+\$([\d,]+\.\d{2,4})\s+\$([\d,]+\.\d{2})$/i);
    if (!m) continue;
    const descricao = m[2].replace(/\s*-\s*/g, '-').replace(/φ\s*/g, 'φ').trim();
    itens.push({ descricao, qtd: num(m[3]), precoUSD: num(m[4]), totalUSD: num(m[5]) });
  }
  return { inv, fornecedor, data, itens, totalDeclarado };
}

export async function lerProformaPDF(arrayBuffer) {
  const linhas = await textoPorLinhas(arrayBuffer);
  return { ...interpretarProforma(linhas), linhas };
}

// ---------------------------------------------------------------------------
// Correspondência: nome do fornecedor  →  produto do sistema
// ---------------------------------------------------------------------------
export const normalizar = (s) => String(s || '').toUpperCase().replace(/[ØΦφ⌀]/g, 'O').replace(/\(CINZA\)|CINZA/g, '').replace(/\s+/g, '').replace(/-+$/, '');

export function nomeFornecedorDoProduto(p) {
  if (p.supplier_name) return p.supplier_name;
  const m = String(p.desc || '').match(/WMRV[\w\-,.ØΦφ]+/i);
  return m ? m[0].replace(/\(CINZA\)/i, '') : '';
}

export function encontrarProduto(item, produtos) {
  const alvo = normalizar(item.descricao);
  // 1) nome do fornecedor gravado no item (correspondência confirmada)
  let achados = produtos.filter(p => p.supplier_name && normalizar(p.supplier_name) === alvo);
  if (achados.length === 1) return { produto: achados[0], como: 'correspondência salva' };
  // 2) modelo dentro da descrição do sistema (redutoras)
  achados = produtos.filter(p => { const n = nomeFornecedorDoProduto(p); return n && normalizar(n) === alvo; });
  if (achados.length === 1) return { produto: achados[0], como: 'modelo na descrição' };
  if (achados.length > 1) return { produto: null, como: 'mais de um possível', opcoes: achados };
  // 3) flange: "FLANGE 30 F" → "FLANGE P/ CAIXA REDUTORA WMRV30"
  const fl = String(item.descricao).match(/FLANGE\s*(\d{2,3})/i);
  if (fl) {
    achados = produtos.filter(p => /FLANGE/i.test(p.desc) && new RegExp(`WMRV${fl[1]}(?!\\d)`, 'i').test(p.desc));
    if (achados.length === 1) return { produto: achados[0], como: 'regra de flange' };
  }
  // 4) motor: carcaça + polos + potência (kW → CV) + monofásico/trifásico
  const mo = String(item.descricao).toUpperCase();
  if (/MOTOR/.test(mo)) {
    const carcaca = (mo.match(/(\d{2,3}B\d{1,2})/) || [])[1];
    const polos = (mo.match(/(\d)P\b/) || [])[1];
    const kw = parseFloat(((mo.match(/([\d.,]+)\s*KW/) || [])[1] || '').replace(',', '.'));
    const CV = { 0.25: '1/3CV', 0.37: '1/2CV', 0.55: '3/4CV', 0.75: '1CV', 1.1: '1,5CV', 1.5: '2CV', 2.2: '3CV', 3: '4CV' };
    const cv = CV[kw];
    const mono = /SINGLE|1PH|1~/.test(mo);
    if (carcaca && polos && cv) {
      achados = produtos.filter(p => {
        const d = String(p.desc).toUpperCase().replace(/\s/g, '');
        return d.startsWith('MOTORIMPORTADO' + cv + '.') && d.includes(carcaca) && d.includes(`.${polos}P.`) && (mono === d.includes('1~'));
      });
      if (achados.length === 1) return { produto: achados[0], como: 'regra de motor' };
    }
  }
  return { produto: null, como: 'não encontrado' };
}
