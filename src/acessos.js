// Quem é quem, e quem pode entrar onde.
//
// ONDE FICA CADA COISA NO FIREBASE (um setor nunca grava na área do outro):
//   artifacts/varivebox-v3-final/public/data/...  Importação (como sempre foi)
//   artifacts/compras-soma/public/data/...        SOMA
//   artifacts/compras-falcoa/public/data/...      Falcoa
//   artifacts/compras-sistema/public/data/...     usuários, permissões e movimentações
import { useEffect, useMemo, useState } from 'react';
import { db, appId, MODO_TESTE, doc, collection, setDoc, getDocs, onSnapshot, writeBatch } from './db';

export const AREA = { importacao: appId, soma: 'compras-soma', falcoa: 'compras-falcoa', sistema: 'compras-sistema' };
export const colDe = (area, nome) => collection(db, 'artifacts', AREA[area], 'public', 'data', nome);
export const docDe = (area, nome, id) => doc(db, 'artifacts', AREA[area], 'public', 'data', nome, id);

// Código (uid) do login do desenvolvedor. O mesmo código entra nas regras do Firebase (firestore.rules),
// que são a trava de verdade; aqui serve só para mostrar ou esconder a tela.
export const DEV_UIDS = MODO_TESTE ? ['teste-matheus'] : ['xXjx4i76G7hec40ayeomAhxkEr63'];
export const ehDev = (uid) => DEV_UIDS.includes(uid);

export const MODULOS_ACESSO = [
  { id: 'importacao', nome: 'Importação', abas: [
    { id: 'dashboard', nome: 'Visão Geral' }, { id: 'register', nome: 'Cadastrar Itens' },
    { id: 'purchases', nome: 'Lançar Compras' }, { id: 'sales', nome: 'Lançar Vendas' },
    { id: 'products', nome: 'Estoque Total' }, { id: 'import', nome: 'Importar Relatórios' }] },
  { id: 'soma', nome: 'SOMA', abas: [
    { id: 'painel', nome: 'Painel' }, { id: 'contagem', nome: 'Contagem' }, { id: 'pedidos', nome: 'Pedidos' },
    { id: 'precos', nome: 'Preços' }, { id: 'ajustes', nome: 'Ajustes' }] },
  { id: 'falcoa', nome: 'Falcoa', abas: [] }
];
export const nomeModulo = (m) => ({ inicio: 'Início', dev: 'Desenvolvedor' })[m] || MODULOS_ACESSO.find(x => x.id === m)?.nome || m;
export const nomeAba = (m, a) => MODULOS_ACESSO.find(x => x.id === m)?.abas.find(x => x.id === a)?.nome || '';

// Sem configuração gravada (conta nova): nada liberado até o desenvolvedor liberar.
export const PERMISSAO_PADRAO = { importacao: { ativo: false, abas: {} }, soma: { ativo: false, abas: {} }, falcoa: { ativo: false, abas: {} } };
export const completar = (p) => Object.fromEntries(MODULOS_ACESSO.map(({ id }) => [id, {
  ativo: p?.[id]?.ativo ?? PERMISSAO_PADRAO[id].ativo, abas: { ...(p?.[id]?.abas || {}) }
}]));
export const pode = (perm, dev, modulo, aba) => {
  if (dev) return true;
  const m = completar(perm)[modulo];
  return !!m?.ativo && (!aba || m.abas[aba] !== false);
};

// Perfil e permissões de quem está logado, em tempo real.
export function useAcesso(user) {
  const [perfil, setPerfil] = useState(undefined); // undefined = carregando
  const [perm, setPerm] = useState(undefined);
  const uid = user?.uid;
  useEffect(() => {
    setPerfil(undefined); setPerm(undefined);
    if (!uid) return;
    // Marca a entrada: é assim que a pessoa aparece na lista do desenvolvedor.
    setDoc(docDe('sistema', 'usuarios', uid), { email: user.email || '', ultimoAcesso: Date.now() }, { merge: true }).catch(e => console.warn('perfil', e.code));
    const a = onSnapshot(docDe('sistema', 'usuarios', uid), s => setPerfil(s.exists() ? s.data() : {}), () => setPerfil({ indisponivel: true }));
    const b = onSnapshot(docDe('sistema', 'permissoes', uid), s => setPerm(s.exists() ? s.data() : null), () => setPerm(null));
    return () => { a(); b(); };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    const dev = ehDev(uid);
    return {
      perfil, dev, carregando: !!uid && (perfil === undefined || perm === undefined),
      eu: uid ? { uid, email: user.email || '', nome: perfil?.nome || (user.email || '').split('@')[0], cor: perfil?.cor || '#64748b', icone: perfil?.icone || 'engrenagem' } : null,
      pode: (modulo, aba) => pode(perm, dev, modulo, aba)
    };
  }, [uid, perfil, perm]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const salvarPerfil = (uid, { nome, cor, icone }) => setDoc(docDe('sistema', 'usuarios', uid), { nome, cor, icone }, { merge: true });
export const salvarPermissao = (uid, perm) => setDoc(docDe('sistema', 'permissoes', uid), { ...completar(perm), atualizadoEm: Date.now() });

// ---------------------------------------------------------------- movimentações
// Só ações de peso (criar/apagar lote, mês, item, importar relatório, mudar acesso). Edição de célula não entra,
// para não encher o banco. Fica no máximo LIMITE registros: o excedente sai quando o desenvolvedor abre a tela.
const LIMITE = 300;
let autor = null;
export const definirAutor = (eu) => { autor = eu; };
export function registrar(modulo, acao, detalhe = '') {
  if (!autor) return;
  const em = Date.now();
  const id = `${em}-${Math.random().toString(36).slice(2, 7)}`;
  setDoc(docDe('sistema', 'registros', id), { em, uid: autor.uid, nome: autor.nome, modulo, acao, detalhe: String(detalhe).slice(0, 160) })
    .catch(e => console.warn('registro', e.code)); // nunca atrapalha a ação principal
}
export async function lerRegistros() {
  const s = await getDocs(colDe('sistema', 'registros'));
  const todos = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.em - a.em);
  const sobra = todos.slice(LIMITE, LIMITE + 400);
  if (sobra.length) {
    const lote = writeBatch(db);
    sobra.forEach(r => lote.delete(docDe('sistema', 'registros', r.id)));
    await lote.commit().catch(e => console.warn('limpeza', e.code));
  }
  return todos.slice(0, LIMITE);
}
