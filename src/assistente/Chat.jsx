// Janela do Assistente VX: botão flutuante, conversa, sugestões e "Ensinar" (respostas novas).
import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, GraduationCap, Trash2 } from 'lucide-react';
import { responder } from './motor';
import { db, appId, doc, setDoc, deleteDoc } from '../db';

const INICIAIS = ['o que preciso pedir?', 'o que está a caminho?', 'o 4104 está vindo?', 'mais vendidos', 'como importar a proforma?'];

function Texto({ t }) {
  return t.split('\n').map((linha, i) => (
    <p key={i} className={i ? 'mt-1' : ''}>
      {linha.split(/(\*\*[^*]+\*\*)/g).map((parte, k) => parte.startsWith('**') ? <b key={k}>{parte.slice(2, -2)}</b> : parte)}
    </p>
  ));
}

export default function Chat({ ctx, isDark }) {
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState([{ de: 'vx', r: { texto: 'Olá! Sou o **Assistente VX**. Respondo sobre o sistema e os seus dados, sem internet e sem custo. Pergunte pelo código ou modelo de um item, ou use uma sugestão.', sugestoes: INICIAIS } }]);
  const [entrada, setEntrada] = useState('');
  const [ensinando, setEnsinando] = useState(null); // { pergunta, resposta }
  const fim = useRef(null);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, aberto, ensinando]);

  const perguntar = (q) => {
    const texto = (q ?? entrada).trim();
    if (!texto) return;
    let r;
    try { r = responder(texto, ctx); } catch (e) { console.error(e); r = { texto: 'Tive um problema para responder essa. Tente de outro jeito.' }; }
    setMsgs(m => [...m, { de: 'eu', texto }, { de: 'vx', r, pergunta: texto }]);
    setEntrada('');
  };

  const salvarEnsino = async () => {
    if (!ensinando?.pergunta.trim() || !ensinando?.resposta.trim()) return;
    const id = `faq-${Date.now()}`;
    await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'assistenteFAQ', id), {
      perguntas: ensinando.pergunta.split('\n').map(s => s.trim()).filter(Boolean), resposta: ensinando.resposta.trim(), criadoEm: new Date().toISOString()
    });
    setMsgs(m => [...m, { de: 'vx', r: { texto: 'Aprendido! Da próxima vez que perguntarem algo parecido, eu respondo isso.' } }]);
    setEnsinando(null);
  };

  const fundo = isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900';
  return (
    <>
      {!aberto && (
        <button onClick={() => setAberto(true)} title="Assistente VX" className="fixed bottom-16 right-5 z-[120] w-14 h-14 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-2xl flex items-center justify-center">
          <MessageCircle size={26} />
        </button>
      )}
      {aberto && (
        <div className={`fixed bottom-4 right-4 z-[120] w-[440px] max-w-[calc(100vw-2rem)] h-[600px] max-h-[calc(100vh-2rem)] rounded-2xl border-2 shadow-2xl flex flex-col overflow-hidden ${fundo}`}>
          <div className="px-4 py-3 bg-orange-500 text-white flex items-center justify-between">
            <div>
              <p className="font-black uppercase text-sm">Assistente VX</p>
              <p className="text-[10px] font-bold opacity-90">Responde só sobre o sistema · sem internet · sem custo</p>
            </div>
            <button onClick={() => setAberto(false)}><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar text-[13px]">
            {msgs.map((m, i) => m.de === 'eu' ? (
              <div key={i} className="flex justify-end"><div className="bg-orange-500 text-white px-3 py-2 rounded-2xl rounded-br-sm max-w-[85%] font-bold">{m.texto}</div></div>
            ) : (
              <div key={i} className="flex flex-col items-start gap-1.5">
                <div className={`px-3 py-2 rounded-2xl rounded-bl-sm max-w-[95%] font-semibold leading-snug ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <Texto t={m.r.texto} />
                  {m.r.tabela && (
                    <div className="mt-2 overflow-x-auto max-h-56 custom-scrollbar">
                      <table className="text-[11px] w-full">
                        <thead><tr>{m.r.tabela.cab.map((c, k) => <th key={k} className="px-1.5 py-1 text-left whitespace-nowrap opacity-70">{c}</th>)}</tr></thead>
                        <tbody>{m.r.tabela.linhas.map((l, k) => <tr key={k} className="border-t border-slate-300/30">{l.map((c, j) => <td key={j} className="px-1.5 py-0.5 whitespace-nowrap">{c ?? '—'}</td>)}</tr>)}</tbody>
                      </table>
                    </div>
                  )}
                </div>
                {(m.r.sugestoes || m.r.naoEntendeu) && (
                  <div className="flex flex-wrap gap-1.5">
                    {(m.r.sugestoes || []).map(s => <button key={s} onClick={() => perguntar(s)} className="text-[11px] px-2.5 py-1 rounded-full border border-orange-400 text-orange-500 font-bold hover:bg-orange-500 hover:text-white">{s}</button>)}
                    {m.r.naoEntendeu && <button onClick={() => setEnsinando({ pergunta: m.pergunta || '', resposta: '' })} className="text-[11px] px-2.5 py-1 rounded-full bg-blue-600 text-white font-bold flex items-center gap-1"><GraduationCap size={12} /> Ensinar</button>}
                  </div>
                )}
              </div>
            ))}
            {ensinando && (
              <div className={`p-3 rounded-xl border-2 border-blue-500 space-y-2 ${isDark ? 'bg-slate-800' : 'bg-blue-50'}`}>
                <p className="text-xs font-black uppercase text-blue-600 flex items-center gap-1"><GraduationCap size={14} /> Ensinar uma resposta</p>
                <label className="text-[10px] font-black uppercase opacity-70 block">Perguntas (uma por linha, jeitos diferentes de perguntar)
                  <textarea rows={2} value={ensinando.pergunta} onChange={e => setEnsinando({ ...ensinando, pergunta: e.target.value })} className="w-full mt-1 p-2 rounded-lg border text-xs font-bold theme-input normal-case" /></label>
                <label className="text-[10px] font-black uppercase opacity-70 block">Resposta
                  <textarea rows={3} value={ensinando.resposta} onChange={e => setEnsinando({ ...ensinando, resposta: e.target.value })} className="w-full mt-1 p-2 rounded-lg border text-xs font-bold theme-input normal-case" /></label>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setEnsinando(null)} className="text-xs font-black uppercase px-3 py-1.5 opacity-70">Cancelar</button>
                  <button onClick={salvarEnsino} className="text-xs font-black uppercase px-3 py-1.5 rounded-lg bg-blue-600 text-white">Salvar</button>
                </div>
              </div>
            )}
            <div ref={fim} />
          </div>
          {ctx.faqExtra?.length > 0 && (
            <details className="px-3 text-[10px] font-bold opacity-80">
              <summary className="cursor-pointer py-1">Respostas ensinadas ({ctx.faqExtra.length})</summary>
              <ul className="max-h-24 overflow-y-auto pb-1">
                {ctx.faqExtra.map(f => (
                  <li key={f.id} className="flex items-center justify-between gap-2 py-0.5">
                    <span className="truncate">{f.perguntas?.[0]}</span>
                    <button title="Apagar esta resposta ensinada" onClick={() => { if (confirm('Apagar esta resposta ensinada?')) deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'assistenteFAQ', f.id)); }} className="text-red-500"><Trash2 size={12} /></button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <form onSubmit={e => { e.preventDefault(); perguntar(); }} className={`p-2 border-t flex gap-2 ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
            <input value={entrada} onChange={e => setEntrada(e.target.value)} placeholder="Ex.: o 4104 está vindo?" className="flex-1 px-3 py-2 rounded-xl border-2 text-sm font-bold outline-none theme-input focus:border-orange-500" autoFocus />
            <button className="px-3 rounded-xl bg-orange-500 text-white"><Send size={18} /></button>
          </form>
        </div>
      )}
    </>
  );
}
