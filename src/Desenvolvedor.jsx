// Área do desenvolvedor: quem acessa o quê, e as movimentações de peso.
import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, X, RefreshCw } from 'lucide-react';
import { MODULOS_ACESSO, colDe, completar, ehDev, lerRegistros, nomeModulo, registrar, salvarPermissao } from './acessos';
import { onSnapshot } from './db';
import { Avatar, Chave, textoTela } from './Usuario';

const quando = (ms) => ms ? new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

export default function Desenvolvedor({ isDark, online, onVoltar, menu }) {
  const [vista, setVista] = useState('usuarios');
  const [usuarios, setUsuarios] = useState(null);
  const [perms, setPerms] = useState(null);
  const [regs, setRegs] = useState(null);
  const [erro, setErro] = useState('');
  const falhou = (e) => { console.error(e); setErro(e.code === 'permission-denied' ? 'O Firebase recusou o acesso. As regras do banco ainda não liberam esta área.' : 'Não consegui falar com o banco. Tente de novo.'); };

  useEffect(() => {
    const a = onSnapshot(colDe('sistema', 'usuarios'), s => setUsuarios(s.docs.map(d => ({ uid: d.id, ...d.data() }))), falhou);
    const b = onSnapshot(colDe('sistema', 'permissoes'), s => setPerms(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))), falhou);
    return () => { a(); b(); };
  }, []);
  const carregarRegs = () => { setRegs(null); lerRegistros().then(setRegs).catch(e => { setRegs([]); falhou(e); }); };
  useEffect(() => { if (vista === 'registros') carregarRegs(); }, [vista]); // eslint-disable-line react-hooks/exhaustive-deps

  const nomeDe = (u) => u.nome || (u.email || '').split('@')[0] || 'Sem nome';
  const mudar = async (u, mod, aba) => {
    const p = completar(perms[u.uid]);
    let ligado, alvo;
    if (aba) { ligado = p[mod.id].abas[aba.id] === false; p[mod.id].abas[aba.id] = ligado; alvo = `${mod.nome} · ${aba.nome}`; }
    else { ligado = !p[mod.id].ativo; p[mod.id].ativo = ligado; alvo = mod.nome; }
    setErro('');
    try { await salvarPermissao(u.uid, p); registrar('dev', ligado ? 'Liberou acesso' : 'Bloqueou acesso', `${nomeDe(u)}: ${alvo}`); } catch (e) { falhou(e); }
  };

  const cartao = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const lista = [...(usuarios || [])].sort((a, b) => (ehDev(b.uid) - ehDev(a.uid)) || nomeDe(a).localeCompare(nomeDe(b)));
  return (
    <div className={`h-screen w-full overflow-y-auto font-bold ${isDark ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900'}`}>
      <header className={`sticky top-0 z-20 px-4 md:px-10 py-3 flex items-center gap-3 border-b ${cartao}`}>
        <button onClick={onVoltar} aria-label="Voltar ao início" className={`p-2 rounded-xl ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}><ArrowLeft size={20} /></button>
        <p className="text-lg font-black flex-1 truncate">Desenvolvedor</p>
        {menu}
      </header>
      <main className="max-w-4xl mx-auto px-4 md:px-10 py-6">
        <div className={`inline-flex p-1 rounded-xl border mb-5 ${cartao}`} role="tablist">
          {[['usuarios', 'Usuários e acessos'], ['registros', 'Movimentações']].map(([id, n]) => <button key={id} role="tab" aria-selected={vista === id} onClick={() => setVista(id)} className={`px-4 py-2 rounded-lg text-sm ${vista === id ? 'bg-orange-600 text-white' : 'text-slate-500'}`}>{n}</button>)}
        </div>
        {erro && <p role="alert" className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{erro}</p>}

        {vista === 'usuarios' && (<>
          <p className="text-sm text-slate-500 mb-4 max-w-prose">Novos logins são criados no Firebase e aparecem aqui depois que a pessoa entra pela primeira vez. As mudanças valem na hora.</p>
          {(!usuarios || !perms) && !erro && <p className="text-sm text-slate-500">Carregando...</p>}
          <div className="space-y-4">
            {perms && lista.map(u => {
              const on = online.find(o => o.uid === u.uid), p = completar(perms[u.uid]), dono = ehDev(u.uid);
              return (
                <section key={u.uid} data-usuario={u.uid} className={`rounded-2xl border-2 p-4 ${cartao}`}>
                  <div className="flex items-center gap-3">
                    <Avatar p={u} size={40} online={!!on} />
                    <div className="min-w-0 flex-1 leading-tight"><p className="truncate">{nomeDe(u)}</p><p className="text-xs text-slate-500 truncate">{u.email}</p></div>
                    <p className="text-xs text-right text-slate-500">{on ? <span className="text-green-600">{textoTela(on.tela)}</span> : <>Último acesso<br />{quando(u.ultimoAcesso)}</>}</p>
                  </div>
                  {dono ? <p className="mt-3 text-sm text-slate-500">Desenvolvedor: acesso a tudo.</p> : (
                    <div className={`mt-3 divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                      {MODULOS_ACESSO.map(mod => (
                        <div key={mod.id} className="py-3">
                          <button role="switch" aria-checked={p[mod.id].ativo} aria-label={`${mod.nome} para ${nomeDe(u)}`} onClick={() => mudar(u, mod)} className="w-full flex items-center justify-between text-sm py-1">
                            <span>{mod.nome}</span><Chave ligado={p[mod.id].ativo} />
                          </button>
                          {p[mod.id].ativo && mod.abas.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-2">
                              {mod.abas.map(aba => { const ok = p[mod.id].abas[aba.id] !== false; return (
                                <button key={aba.id} aria-pressed={ok} onClick={() => mudar(u, mod, aba)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border ${ok ? 'bg-green-600/10 border-green-600/40 text-green-700' : 'border-slate-400/40 text-slate-500 line-through'}`}>{ok ? <Check size={13} /> : <X size={13} />}{aba.nome}</button>); })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>)}

        {vista === 'registros' && (<>
          <div className="flex items-start gap-3 mb-4"><p className="flex-1 text-sm text-slate-500 max-w-prose">Só o que pesa: criar, apagar ou desligar lotes e meses, cadastrar ou apagar itens, importar relatórios e mudar acessos. Ficam as últimas 300.</p>
            <button onClick={carregarRegs} aria-label="Atualizar" className={`p-2 rounded-xl border ${cartao}`}><RefreshCw size={16} /></button></div>
          {!regs ? <p className="text-sm text-slate-500">Carregando...</p> : regs.length === 0 ? <p className="text-sm text-slate-500">Nenhuma movimentação ainda.</p> : (
            <ul className={`rounded-2xl border-2 divide-y ${cartao} ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
              {regs.map(r => { const u = usuarios?.find(x => x.uid === r.uid); return (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <Avatar p={u} size={28} />
                  <div className="flex-1 min-w-0 leading-snug"><p><span className="font-black">{u?.nome || r.nome}</span> · {r.acao}</p><p className="text-xs text-slate-500 break-words">{nomeModulo(r.modulo)}{r.detalhe ? ` · ${r.detalhe}` : ''}</p></div>
                  <time className="text-xs text-slate-500 shrink-0">{quando(r.em)}</time>
                </li>); })}
            </ul>
          )}
        </>)}
      </main>
    </div>
  );
}
