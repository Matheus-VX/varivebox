// Contas da SOMA, sem tela: estoque por contagem, consumo, projeção, sugestão em caixas fechadas, preço e ABC.
// A SOMA não tem relatório de saídas. O consumo vem das contagens mensais:
//   consumo = contagem anterior + recebido no período − contagem nova
// Enquanto não há contagens suficientes, usa o ritmo de compra como estimativa (e a tela avisa).
export const DIA = 86400000, MES = 30.4;
export const ms = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const hojeISO = () => { const d = new Date(); return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
export const somaDias = (s, n) => iso(ms(s) + Math.round(n) * DIA);
export const dias = (a, b) => Math.round((ms(b) - ms(a)) / DIA);
export const CONFIG_PADRAO = { prazo: 30, intervalo: 60, seguranca: 30, acrescimo: 6.5 };

const qtd = (p, id) => p.itens?.[id]?.q || 0;
const porData = (l) => [...l].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
const recebidoEntre = (pedidos, id, de, ate) => pedidos.filter(p => p.status === 'recebido' && p.recebidoEm > de && p.recebidoEm <= ate).reduce((s, p) => s + qtd(p, id), 0);
export const totalPedido = (p) => Object.values(p.itens || {}).reduce((s, i) => s + (i.q || 0) * (i.p || 0), 0);

// Último preço pago/combinado até a data, mais os reajustes avisados para depois dele.
export function precoEm(item, data, pedidos, reajustes = []) {
  let base = null, de = '';
  for (const p of porData(pedidos)) if (p.data <= data && p.itens?.[item.id]?.p) { base = p.itens[item.id].p; de = p.data; }
  if (base == null) return null;
  const v = porData(reajustes).filter(r => r.data > de && r.data <= data && (r.alvo === 'todos' || r.alvo === item.tipo)).reduce((x, r) => x * (1 + r.pct / 100), base);
  return Math.round(v * 100) / 100;
}

// Saída de cada item entre uma contagem e a seguinte.
export function saidas(item, contagens, pedidos) {
  const l = porData(contagens).filter(c => c.itens?.[item.id]);
  return l.slice(1).map((c, i) => {
    const antes = l[i], rec = recebidoEntre(pedidos, item.id, antes.data, c.data);
    return { de: antes.data, ate: c.data, dias: dias(antes.data, c.data), recebido: rec, q: antes.itens[item.id].q + rec - c.itens[item.id].q };
  });
}

function ritmoCompra(item, pedidos) {
  const l = porData(pedidos.filter(p => p.status === 'recebido')).slice(-9);
  if (l.length < 2) return 0;
  const d = dias(l[0].data, l[l.length - 1].data);
  return d > 0 ? l.slice(0, -1).reduce((s, p) => s + qtd(p, item.id), 0) / d : 0;
}

export const chegada = (p, cfg, hoje) => { const c = p.previsao || somaDias(p.data, cfg.prazo); return c < hoje ? hoje : c; };

// Estoque dia a dia, descontando o consumo e somando o que está para chegar.
export function projetar({ estoque, d, entradas, hoje, ate }) {
  const serie = []; let e = estoque, ruptura = null;
  const mapa = {}; entradas.forEach(x => { mapa[x.data] = (mapa[x.data] || 0) + x.q; });
  for (let i = 0, n = Math.max(0, dias(hoje, ate)); i <= n; i++) {
    const data = somaDias(hoje, i);
    e += mapa[data] || 0;
    if (i > 0) e -= d;
    if (e <= 0) { e = 0; if (d > 0 && !ruptura) ruptura = data; }
    serie.push({ data, q: e });
  }
  return { serie, ruptura, final: e };
}

// contarCaminho = false: o que está a caminho aparece, mas não entra em duração, situação nem previsão.
export function analisar({ itens, pedidos, contagens, reajustes = [], config, hoje = hojeISO(), contarCaminho = true }) {
  const cfg = { ...CONFIG_PADRAO, ...config };
  const abertos = porData(pedidos.filter(p => p.status !== 'recebido'));
  const todos = porData(pedidos);
  const ultimo = todos[todos.length - 1]?.data;
  let proximo = ultimo ? somaDias(ultimo, cfg.intervalo) : hoje;
  if (proximo < hoje) proximo = hoje;
  const conts = porData(contagens), ultCont = conts[conts.length - 1] || null;

  const linhas = [...itens].sort((a, b) => a.ordem - b.ordem).map(item => {
    const c = [...conts].reverse().find(x => x.itens?.[item.id]);
    const sd = saidas(item, contagens, pedidos), boas = sd.filter(s => s.q >= 0 && s.dias >= 7).slice(-6);
    const diasCont = boas.reduce((s, x) => s + x.dias, 0);
    const dCompra = ritmoCompra(item, pedidos), dCont = diasCont ? boas.reduce((s, x) => s + x.q, 0) / diasCont : 0;
    const peso = Math.min(1, diasCont / 180); // com 6 meses de contagem, deixa de usar as compras
    const d = item.ativo === false ? 0 : peso * dCont + (1 - peso) * dCompra;
    const contado = c?.itens[item.id].q || 0;
    const base = contado + (c ? recebidoEntre(pedidos, item.id, c.data, hoje) : 0);
    const estoque = Math.max(0, base - (c ? Math.max(0, dias(c.data, hoje)) * d : 0));
    const aCaminho = abertos.reduce((s, p) => s + qtd(p, item.id), 0);
    const entradas = contarCaminho ? abertos.filter(p => qtd(p, item.id)).map(p => ({ data: chegada(p, cfg, hoje), q: qtd(p, item.id), pedido: p.id })) : [];
    const proj = projetar({ estoque, d, entradas, hoje, ate: somaDias(hoje, 900) });
    const mesesTotal = d > 0 ? (estoque + entradas.reduce((s, x) => s + x.q, 0)) / d / MES : null;
    const minimo = d * cfg.seguranca, preco = precoEm(item, hoje, pedidos, reajustes);
    const cedo = somaDias(hoje, cfg.prazo);                                   // o que um pedido feito hoje ainda salva
    const limite = somaDias(proximo, cfg.prazo);                              // chegada do próximo pedido regular
    let status = 'ok';
    if (d <= 0) status = 'parado';
    else if (proj.ruptura && proj.ruptura <= cedo) status = 'falta';
    else if ((proj.serie.find(x => x.data === limite)?.q ?? 0) < minimo) status = 'antecipar';
    else if (mesesTotal * MES > 2 * (cfg.prazo + cfg.intervalo + cfg.seguranca)) status = 'folga';
    return { item, d, mes: d * MES, fonte: peso >= 1 ? 'contagem' : peso > 0 ? 'misto' : 'compras', contado, contadoEm: c?.data, contagem: c?.itens[item.id], estoque, aCaminho, entradas,
      acaba: proj.ruptura, pedirAte: proj.ruptura ? somaDias(proj.ruptura, -cfg.seguranca - cfg.prazo) : null, // último dia para pedir sem usar a segurança
      meses: d > 0 ? estoque / d / MES : null, mesesTotal, minimo, preco, valor: base * (preco || 0), status, saidas: sd };
  });

  const total = linhas.reduce((s, l) => s + l.d * (l.preco || 0), 0);
  let ac = 0;
  [...linhas].sort((a, b) => b.d * (b.preco || 0) - a.d * (a.preco || 0)).forEach(l => {
    const v = l.d * (l.preco || 0), antes = total ? ac / total : 1; ac += v;
    l.gastoMes = v * MES; l.parte = total ? v / total : 0; l.abc = v === 0 ? 'C' : antes < 0.8 ? 'A' : antes < 0.95 ? 'B' : 'C';
  });
  return { cfg, hoje, linhas, proximo, abertos, ultCont, porId: Object.fromEntries(linhas.map(l => [l.item.id, l])) };
}

// Quantas caixas pedir num pedido feito em `data`: ao chegar, o estoque deve durar até o pedido seguinte chegar + segurança.
export function sugerir(an, data, ignorar) {
  const { cfg, hoje } = an, cheg = somaDias(data < hoje ? hoje : data, cfg.prazo);
  return Object.fromEntries(an.linhas.map(l => {
    if (l.d <= 0) return [l.item.id, 0];
    const entradas = l.entradas.filter(e => e.pedido !== ignorar && e.data <= cheg);
    const { final } = projetar({ estoque: l.estoque, d: l.d, entradas, hoje, ate: cheg });
    const falta = l.d * (cfg.intervalo + cfg.seguranca) - final;
    return [l.item.id, falta > 0 ? Math.ceil(falta / l.item.lote) : 0];
  }));
}

// Aponta contagem que não fecha, antes de gravar.
export function conferir(item, q, data, linha, contagens, pedidos) {
  const antes = porData(contagens).filter(c => c.data < data && c.itens?.[item.id]).pop();
  if (!antes) return null;
  const rec = recebidoEntre(pedidos, item.id, antes.data, data), saiu = antes.itens[item.id].q + rec - q, n = dias(antes.data, data);
  const base = { saiu, rec, n, antes: antes.itens[item.id].q };
  if (saiu < 0) return { ...base, tipo: 'erro', txt: `Sobrou mais do que havia: ${Math.abs(saiu).toLocaleString('pt-BR')} peças a mais (${(Math.abs(saiu) / item.lote).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cx). Confira a contagem ou um pedido recebido sem baixa.` };
  const esperado = (linha?.d || 0) * n;
  if (n >= 7 && esperado > item.lote && saiu > esperado * 2.5) return { ...base, tipo: 'aviso', txt: `Saiu bem mais que o normal: ${saiu.toLocaleString('pt-BR')} peças em ${n} dias (o esperado era cerca de ${Math.round(esperado).toLocaleString('pt-BR')}).` };
  return base;
}
