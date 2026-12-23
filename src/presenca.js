// Quem está online e onde, e o cursor de quem está na MESMA tela.
//
// Usa o Realtime Database (e não o Firestore): cursor gera muita gravação, e o Firestore gratuito tem
// limite diário de gravações, que é o mesmo do sistema de compras. O Realtime Database cobra por tráfego
// e apaga sozinho o registro de quem fecha a página.
import { useEffect, useRef, useState } from 'react';
import { MODO_TESTE, app } from './db';

// Endereço do Realtime Database. Vazio = presença desligada, sem quebrar nada.
const URL_RTDB = 'https://controle-de-estoque-53b05-default-rtdb.firebaseio.com';
export const PRESENCA_ATIVA = MODO_TESTE || !!URL_RTDB;

const sessao = Math.random().toString(36).slice(2, 10);

// ------------------------------------------------- transporte de teste (abas do mesmo navegador)
function transporteTeste() {
  const canal = new BroadcastChannel('varivebox-presenca');
  const gente = {}, curs = {};
  let eu = null, telaCursor = null, avisaGente = () => {}, avisaCurs = () => {};
  const emitir = () => { avisaGente({ ...gente }); };
  const enviar = (m) => { try { canal.postMessage({ ...m, s: sessao }); } catch { /* canal já fechado */ } };
  canal.onmessage = ({ data: m }) => {
    if (m.t === 'oi') { gente[m.s] = { ...m.d, visto: Date.now() }; emitir(); if (m.novo && eu) enviar({ t: 'oi', d: eu }); }
    if (m.t === 'tchau') { delete gente[m.s]; delete curs[m.s]; emitir(); avisaCurs({ ...curs }); }
    if (m.t === 'cursor') { if (m.d && m.tela === telaCursor) curs[m.s] = m.d; else delete curs[m.s]; avisaCurs({ ...curs }); }
  };
  const sair = () => enviar({ t: 'tchau' });
  window.addEventListener('pagehide', sair);
  return {
    entrar(d, cb) { avisaGente = cb; const novo = !eu; eu = d; gente[sessao] = d; enviar({ t: 'oi', d, novo }); emitir(); },
    atualizar(d) { eu = d; gente[sessao] = d; enviar({ t: 'oi', d }); emitir(); },
    ouvirCursores(tela, cb) { telaCursor = tela; avisaCurs = cb; Object.keys(curs).forEach(k => delete curs[k]); return () => { telaCursor = null; avisaCurs = () => {}; }; },
    cursor(tela, d) { enviar({ t: 'cursor', tela, d }); },
    async sair() { if (!eu) return; sair(); eu = null; delete gente[sessao]; window.removeEventListener('pagehide', sair); canal.close(); }
  };
}

// ------------------------------------------------- transporte real
async function transporteFirebase(uid) {
  const r = await import('firebase/database');
  const bd = r.getDatabase(app, URL_RTDB);
  const minha = r.ref(bd, `presenca/${uid}/${sessao}`);
  const cursorRef = (tela) => r.ref(bd, `cursores/${tela}/${uid}/${sessao}`);
  const plano = (v) => Object.fromEntries(Object.values(v || {}).flatMap(ss => Object.entries(ss)));
  let eu = null, soltar = [], telaArmada = null, fechado = false;
  const ignora = (p) => p.catch(e => console.warn('presença', e.code || e.message));
  return {
    entrar(d, cb) {
      eu = d;
      soltar.push(r.onValue(r.ref(bd, '.info/connected'), s => {
        if (!s.val()) return;
        telaArmada = null; // a reconexão perde os onDisconnect anteriores
        ignora(r.onDisconnect(minha).remove().then(() => r.set(minha, eu)));
      }));
      soltar.push(r.onValue(r.ref(bd, 'presenca'), s => cb(plano(s.val())), () => cb({})));
    },
    atualizar(d) { eu = d; if (!fechado) ignora(r.set(minha, d)); },
    ouvirCursores: (tela, cb) => r.onValue(r.ref(bd, `cursores/${tela}`), s => { const v = plano(s.val()); delete v[sessao]; cb(v); }, () => cb({})),
    cursor(tela, d) {
      if (fechado) return;
      const c = cursorRef(tela);
      if (!d) { ignora(r.remove(c)); return; }
      if (telaArmada !== tela) { telaArmada = tela; ignora(r.onDisconnect(c).remove()); }
      ignora(r.set(c, d));
    },
    sair() { if (fechado) return Promise.resolve(); fechado = true; soltar.forEach(f => f()); return ignora(r.remove(minha)); }
  };
}

// ------------------------------------------------- hook
// tela: 'importacao:sales' | 'inicio' | ...
export function usePresenca(eu, tela) {
  const [gente, setGente] = useState({});
  const [t, setT] = useState(null);
  const atual = useRef(null);
  const dados = eu && { uid: eu.uid, nome: eu.nome, cor: eu.cor, icone: eu.icone, tela };
  atual.current = dados;
  const chave = dados ? JSON.stringify(dados) : '';

  useEffect(() => {
    if (!eu?.uid || !PRESENCA_ATIVA) return;
    let vivo = true, tr = null;
    (async () => {
      tr = MODO_TESTE ? transporteTeste() : await transporteFirebase(eu.uid);
      if (!vivo) { tr.sair(); return; }
      tr.entrar(atual.current, g => { if (vivo) setGente(g); });
      setT(tr);
    })().catch(e => console.warn('presença', e));
    return () => { vivo = false; tr?.sair(); setT(null); setGente({}); };
  }, [eu?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (t && atual.current) t.atualizar(atual.current); }, [t, chave]);

  // Uma linha por pessoa, mesmo com várias abas abertas; quem está na minha tela tem prioridade.
  const porPessoa = {};
  Object.entries(gente).forEach(([s, g]) => { if (g?.uid && (!porPessoa[g.uid] || g.tela === tela)) porPessoa[g.uid] = { ...g, sessao: s }; });
  const online = Object.values(porPessoa).sort((a, b) => a.nome.localeCompare(b.nome));
  const acompanhado = Object.entries(gente).some(([s, g]) => s !== sessao && g?.tela === tela);
  return { online, acompanhado, transporte: t };
}
