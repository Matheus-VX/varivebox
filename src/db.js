// Camada de dados do Varivebox.
// - Modo normal: usa o Firebase real (Firestore + Auth), exatamente como antes.
// - Modo teste (VITE_MODO_TESTE=1, só no computador): usa uma cópia local dos dados,
//   guardada no navegador. NADA é lido ou gravado no Firebase nesse modo.
import { initializeApp } from 'firebase/app';
import * as fs from 'firebase/firestore';
import * as fa from 'firebase/auth';

export const MODO_TESTE = import.meta.env.VITE_MODO_TESTE === '1';
export const appId = 'varivebox-v3-final';

const firebaseConfig = {
  apiKey: "AIzaSyDVFYq1pU_65OrVUnqIP59otQ4AuiQgSVA",
  authDomain: "controle-de-estoque-53b05.firebaseapp.com",
  projectId: "controle-de-estoque-53b05",
  storageBucket: "controle-de-estoque-53b05.firebasestorage.app",
  messagingSenderId: "451168347549",
  appId: "1:451168347549:web:e8527565e0daba9d483b74",
  measurementId: "G-ZZ1BBM7HRX"
};

// ---------------------------------------------------------------------------
// Banco simulado (modo teste)
// ---------------------------------------------------------------------------
const CHAVE = 'varivebox-teste-store';
const store = { cols: {}, listeners: [] }; // cols: { 'a/b/c': { docId: data } }
let pronto = null;

const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(store.cols)); } catch { /* sem armazenamento */ } };
const clone = (o) => JSON.parse(JSON.stringify(o));

async function carregarTeste() {
  if (pronto) return pronto;
  pronto = (async () => {
    let salvo = null;
    try { salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { salvo = null; }
    if (salvo) { store.cols = salvo; return; }
    const r = await fetch(`${import.meta.env.BASE_URL}teste/backup.json`);
    const b = await r.json();
    const base = `artifacts/${appId}/public/data`;
    for (const [nome, docs] of Object.entries(b.dados)) {
      store.cols[`${base}/${nome}`] = Object.fromEntries(docs.map(({ id, ...rest }) => [id, rest]));
    }
    salvar();
  })();
  return pronto;
}

export async function resetarDadosTeste() {
  localStorage.removeItem(CHAVE); pronto = null; store.cols = {};
  await carregarTeste(); notificar();
}

function notificar() {
  for (const l of store.listeners) entregar(l);
}
function entregar(l) {
  const docs = Object.entries(store.cols[l.path] || {}).map(([id, data]) => ({ id, data: () => clone(data) }));
  l.cb({ docs });
}

const mock = {
  collection: (_db, ...p) => ({ path: p.join('/') }),
  doc: (_db, ...p) => ({ col: p.slice(0, -1).join('/'), id: p[p.length - 1] }),
  async getDoc(ref) {
    await carregarTeste();
    const d = store.cols[ref.col]?.[ref.id];
    return { exists: () => d !== undefined, data: () => clone(d) };
  },
  async getDocs(colRef) {
    await carregarTeste();
    return { docs: Object.entries(store.cols[colRef.path] || {}).map(([id, data]) => ({ id, data: () => clone(data) })) };
  },
  async setDoc(ref, data, opts) {
    await carregarTeste();
    const col = (store.cols[ref.col] ||= {});
    col[ref.id] = opts?.merge ? { ...(col[ref.id] || {}), ...clone(data) } : clone(data);
    salvar(); notificar();
  },
  async updateDoc(ref, data) {
    await carregarTeste();
    const col = (store.cols[ref.col] ||= {});
    if (!col[ref.id]) throw new Error('Documento não existe: ' + ref.id);
    col[ref.id] = { ...col[ref.id], ...clone(data) };
    salvar(); notificar();
  },
  async deleteDoc(ref) {
    await carregarTeste();
    delete store.cols[ref.col]?.[ref.id];
    salvar(); notificar();
  },
  onSnapshot(colRef, cb) {
    const l = { path: colRef.path, cb };
    store.listeners.push(l);
    carregarTeste().then(() => entregar(l));
    return () => { store.listeners = store.listeners.filter(x => x !== l); };
  },
  writeBatch() {
    const ops = [];
    return {
      set: (ref, data, opts) => ops.push(() => mock.setDoc(ref, data, opts)),
      update: (ref, data) => ops.push(() => mock.updateDoc(ref, data)),
      delete: (ref) => ops.push(() => mock.deleteDoc(ref)),
      async commit() { for (const op of ops) await op(); }
    };
  }
};

const usuarioTeste = { uid: 'usuario-teste', email: 'teste@local' };
let authListeners = [];
let logado = true;
const mockAuth = {
  getAuth: () => ({}),
  onAuthStateChanged(_a, cb) {
    authListeners.push(cb);
    setTimeout(() => cb(logado ? usuarioTeste : null), 0);
    return () => { authListeners = authListeners.filter(x => x !== cb); };
  },
  async signInWithEmailAndPassword() { logado = true; authListeners.forEach(cb => cb(usuarioTeste)); },
  async signOut() { logado = false; authListeners.forEach(cb => cb(null)); }
};

// ---------------------------------------------------------------------------
// Exportações usadas pelo App
// ---------------------------------------------------------------------------
let _auth, _db;
if (!MODO_TESTE) {
  const app = initializeApp(firebaseConfig);
  _auth = fa.getAuth(app);
  _db = fs.getFirestore(app);
} else {
  _auth = {}; _db = {};
}
export const auth = _auth;
export const db = _db;

const F = MODO_TESTE ? mock : fs;
const A = MODO_TESTE ? mockAuth : fa;
export const collection = F.collection, doc = F.doc, getDoc = F.getDoc, getDocs = F.getDocs,
  setDoc = F.setDoc, updateDoc = F.updateDoc, deleteDoc = F.deleteDoc, onSnapshot = F.onSnapshot, writeBatch = F.writeBatch;
export const signInWithEmailAndPassword = A.signInWithEmailAndPassword, onAuthStateChanged = A.onAuthStateChanged, signOut = A.signOut;
