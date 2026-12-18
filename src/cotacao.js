// Cotação do dólar comercial (USD → BRL) em tempo real.
// Fonte principal: AwesomeAPI (gratuita, sem chave). Reserva: open.er-api.com.
import { useEffect, useState, useCallback } from 'react';

const FONTES = [
  async () => {
    const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL');
    const j = await r.json();
    const q = j.USDBRL;
    return { valor: parseFloat(q.bid), variacao: parseFloat(q.pctChange), fonte: 'AwesomeAPI', em: new Date(parseInt(q.timestamp) * 1000) };
  },
  async () => {
    const r = await fetch('https://open.er-api.com/v6/latest/USD');
    const j = await r.json();
    return { valor: j.rates.BRL, variacao: null, fonte: 'ExchangeRate-API', em: new Date(j.time_last_update_unix * 1000) };
  }
];

export function useCotacaoDolar(intervaloMin = 5) {
  const [cot, setCot] = useState({ valor: null, carregando: true, erro: false });
  const atualizar = useCallback(async () => {
    for (const f of FONTES) {
      try {
        const c = await f();
        if (c.valor > 0) { setCot({ ...c, carregando: false, erro: false }); return; }
      } catch { /* tenta a próxima fonte */ }
    }
    setCot(c => ({ ...c, carregando: false, erro: true }));
  }, []);
  useEffect(() => {
    atualizar();
    const t = setInterval(atualizar, intervaloMin * 60000);
    return () => clearInterval(t);
  }, [atualizar, intervaloMin]);
  return { ...cot, atualizar };
}

export const fmtUSD = (v) => v == null || isNaN(v) ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const fmtBRL = (v) => v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
