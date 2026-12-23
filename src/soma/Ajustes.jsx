import React, { useState } from 'react';
import { Download, Save } from 'lucide-react';
import { fazerBackup } from '../backup';
import { Titulo, num, tema } from './ui';

const CAMPOS = [['prazo', 'Prazo de entrega', 'dias entre o pedido e a chegada'], ['intervalo', 'Intervalo entre pedidos', 'dias'], ['seguranca', 'Estoque de segurança', 'dias de consumo que nunca devem faltar'], ['acrescimo', 'Acréscimo no total', '% somados ao valor do pedido (a planilha usava 6,5)']];
export default function Ajustes({ an, isDark, salvarConfig, salvarItem, areas }) {
  const t = tema(isDark);
  const [c, setC] = useState(() => Object.fromEntries(CAMPOS.map(([k]) => [k, String(an.cfg[k]).replace('.', ',')])));
  const [msg, setMsg] = useState(''), [bk, setBk] = useState('');
  const gravar = async () => { try { await salvarConfig({ prazo: Math.max(0, Math.round(num(c.prazo))), intervalo: Math.max(1, Math.round(num(c.intervalo))), seguranca: Math.max(0, Math.round(num(c.seguranca))), acrescimo: num(c.acrescimo) }); setMsg('Gravado.'); } catch (e) { console.error(e); setMsg('Não consegui gravar. Tente de novo.'); } };
  const backup = async () => { setBk('Gerando...'); try { await fazerBackup('ambos', areas); setBk('Backup baixado (Excel e JSON).'); } catch (e) { console.error(e); setBk('Não consegui gerar o backup.'); } };
  return (
    <div className="space-y-4">
      <section className={`${t.card} p-4`}><Titulo sub="Mudar aqui muda a sugestão de pedido e os avisos na hora.">Regras da compra</Titulo>
        <div className="grid sm:grid-cols-2 gap-4">{CAMPOS.map(([k, n, d]) => <label key={k} className="text-sm">{n}<input inputMode="decimal" value={c[k]} onChange={e => { setMsg(''); setC({ ...c, [k]: e.target.value.replace(/[^\d.,]/g, '') }); }} className={`${t.campo} block w-full px-3 py-2.5 mt-1`} /><span className={`text-xs ${t.fraco}`}>{d}</span></label>)}</div>
        <div className="flex items-center gap-3 mt-4"><button className={t.botao} onClick={gravar}><Save size={16} /> Gravar regras</button><span className="text-sm">{msg}</span></div></section>
      <section className={`${t.card} p-4`}><Titulo sub="Peças por caixa: é o múltiplo dos pedidos e o que multiplica a contagem. Contagens e pedidos já gravados não mudam.">Itens e caixas</Titulo>
        <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{an.linhas.map(({ item: i }) => <tr key={i.id} data-item={i.id} className={`border-t ${t.linha}`}><td className="py-2 px-2 min-w-[150px]">{i.curto}<br /><span className={`text-xs ${t.fraco}`}>{i.cod || 'sem código'}</span></td>
          <td className="px-2"><input inputMode="numeric" aria-label={`Peças por caixa de ${i.curto}`} defaultValue={i.lote} key={i.lote} onBlur={e => { const v = parseInt(e.target.value) || 0; if (v > 0 && v !== i.lote) { if (confirm(`Mudar a caixa de ${i.curto} de ${i.lote} para ${v} peças?`)) salvarItem(i, { lote: v }); else e.target.value = i.lote; } else e.target.value = i.lote; }} className={`${t.campo} w-20 px-2 py-2 text-center`} /> <span className={`text-xs ${t.fraco}`}>por caixa</span></td>
          <td className="px-2"><label className="inline-flex items-center gap-2 whitespace-nowrap py-2"><input type="checkbox" checked={i.ativo !== false} onChange={e => salvarItem(i, { ativo: e.target.checked })} className="w-5 h-5" /> Em uso</label></td></tr>)}</tbody></table></div></section>
      <section className={`${t.card} p-4`}><Titulo sub="Baixa uma cópia dos setores que você acessa." acao={<button className={t.botao2} onClick={backup}><Download size={16} /> Fazer backup</button>}>Backup</Titulo>{bk && <p className="text-sm">{bk}</p>}</section>
    </div>
  );
}
