import { useEffect, useMemo, useState } from 'react';
import {
  collection, query, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc,
} from 'firebase/firestore';
import { Copy, ExternalLink, MessageCircle, Search, UserPlus, Check, Trash2, X } from 'lucide-react';
import { db } from '../firebase';
import { APP_ID } from '../utils/constants';
import { useUI } from '../context/UIContext';
import { useAuthContext } from '../context/AuthContext';
import { useConfirm } from '../hooks/useConfirm';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import {
  PLACEMENT_COLLECTION, PLACEMENT_PUBLIC_PATH, PLACEMENT_BANDS, PLACEMENT_SKILLS, whatsappDigits,
} from '../constants/placement';

const col = (name) => collection(db, 'artifacts', APP_ID, 'public', 'data', name);
const ref = (id) => doc(db, 'artifacts', APP_ID, 'public', 'data', PLACEMENT_COLLECTION, id);

const quando = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  if (!d) return '—';
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
const banda = (r) => PLACEMENT_BANDS[r?.bandIndex] || PLACEMENT_BANDS[0];
const confianca = (r) => Math.round((r?.probs?.[r.bandIndex] || 0) * 100);

function BandPill({ r }) {
  const b = banda(r);
  return (
    <span className="inline-flex items-center rounded-pill px-2.5 py-1 text-su-xs font-semibold whitespace-nowrap" style={{ background: b.bg, color: b.fg }}>
      {r.band || b.book}
    </span>
  );
}

/** Aba "Placement Tests": link para os responsáveis + resultados que chegam do teste público. */
export default function PlacementTests() {
  const { toastMsg } = useUI();
  const { role } = useAuthContext();
  const { confirmState, requestConfirm, handleConfirm, handleCancel } = useConfirm();
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(null);
  const [salvandoLead, setSalvandoLead] = useState(null);

  const link = `${window.location.origin}${PLACEMENT_PUBLIC_PATH}`;
  const msgWhats = `Olá! Este é o teste de nivelamento de inglês da SpeakUp para crianças. Leva uns 15 minutos, tem figuras e áudio (use fone ou caixa de som): ${link}`;

  useEffect(() => {
    const q = query(col(PLACEMENT_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      setLista(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setCarregando(false);
    }, (err) => {
      console.error('[PlacementTests]', err);
      setCarregando(false);
      toastMsg('Erro ao carregar os placement tests.');
    });
  }, [toastMsg]);

  const filtrada = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return lista;
    return lista.filter((r) => `${r.childName} ${r.parentName} ${r.phone}`.toLowerCase().includes(t));
  }, [lista, busca]);

  const atual = aberto ? lista.find((r) => r.id === aberto) : null;

  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); toastMsg('Link copiado.'); }
    catch { toastMsg(link); }
  };

  const criarLead = async (r) => {
    if (r.leadId) return;
    setSalvandoLead(r.id);
    try {
      const b = banda(r);
      const data = new Date((r.createdAt?.toMillis?.() ?? Date.now())).toLocaleDateString('pt-BR');
      const lead = await addDoc(col('leads'), {
        name: r.childName,
        contact: `${r.parentName} · ${r.phone}`,
        interest: 'Kids',
        level: b.nivelLead,
        status: 'novo',
        notes: `Placement test Kids (${data}): ${r.band} · ${r.cefr}${r.position ? ` · ${r.position}` : ''}. Responsável: ${r.parentName}.`,
        source: 'placement-kids',
        placementId: r.id,
        createdAt: Date.now(),
      });
      await updateDoc(ref(r.id), { leadId: lead.id, status: 'lead' });
      toastMsg('Lead criado.');
    } catch (err) {
      console.error('[PlacementTests] Erro ao criar lead:', err);
      toastMsg('Erro ao criar o lead.');
    } finally {
      setSalvandoLead(null);
    }
  };

  const salvarNotas = async (r, notas) => {
    if ((r.notas || '') === notas) return;
    try { await updateDoc(ref(r.id), { notas }); toastMsg('Observações salvas.'); }
    catch (err) { console.error(err); toastMsg('Erro ao salvar as observações.'); }
  };

  const excluir = async (r) => {
    const ok = await requestConfirm({
      title: 'Excluir resultado?',
      message: `Excluir o placement test de ${r.childName}? O lead, se já foi criado, continua nos Leads.`,
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    try { await deleteDoc(ref(r.id)); setAberto(null); toastMsg('Resultado excluído.'); }
    catch (err) { console.error(err); toastMsg('Erro ao excluir.'); }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      {/* Link para os responsáveis */}
      <section className="rounded-su-md border border-subtle bg-surface-card p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[16rem]">
            <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Link para os responsáveis · Kids</p>
            <p className="mt-1 font-display font-bold text-lg text-content-strong break-all">{link}</p>
            <p className="text-su-sm text-content-muted">Teste adaptativo de 40 questões (Fly High 1 → Wider World 1). O responsável informa nome e WhatsApp; o resultado aparece aqui.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={copiar} className="px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover flex items-center gap-2">
              <Copy size={15} /> Copiar link
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(msgWhats)}`} target="_blank" rel="noreferrer"
              className="px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50">
              <MessageCircle size={15} /> Enviar por WhatsApp
            </a>
            <a href={PLACEMENT_PUBLIC_PATH} target="_blank" rel="noreferrer"
              className="px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50">
              <ExternalLink size={15} /> Abrir
            </a>
          </div>
        </div>
      </section>

      {/* Resumo + busca */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por criança, responsável ou telefone"
            className="w-full h-10 pl-9 pr-3 rounded-su-sm border border-strong bg-surface-card text-su-sm focus:outline-none focus:border-focus focus:shadow-ring-accent" />
        </div>
        <span className="text-su-sm text-content-muted">
          {lista.length} resultado{lista.length === 1 ? '' : 's'} · {lista.filter((r) => !r.leadId).length} ainda fora dos Leads
        </span>
      </div>

      {/* Tabela */}
      <section className="rounded-su-md border border-subtle bg-surface-card shadow-card overflow-x-auto">
        <table className="w-full text-su-sm">
          <thead>
            <tr className="text-left text-su-xs uppercase tracking-caps text-content-muted border-b border-subtle">
              <th className="px-4 py-3 font-semibold">Data</th>
              <th className="px-4 py-3 font-semibold">Criança</th>
              <th className="px-4 py-3 font-semibold">Responsável</th>
              <th className="px-4 py-3 font-semibold">Turma recomendada</th>
              <th className="px-4 py-3 font-semibold">Confiança</th>
              <th className="px-4 py-3 font-semibold text-right">Leads</th>
            </tr>
          </thead>
          <tbody>
            {carregando && <tr><td colSpan={6} className="px-4 py-8 text-center text-content-muted">Carregando…</td></tr>}
            {!carregando && filtrada.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-content-muted">Nenhum placement test ainda. Mande o link acima para os responsáveis.</td></tr>
            )}
            {filtrada.map((r) => (
              <tr key={r.id} onClick={() => setAberto(r.id)} className="border-b border-subtle last:border-0 hover:bg-gr-50 cursor-pointer">
                <td className="px-4 py-3 text-content-muted whitespace-nowrap">{quando(r.createdAt)}</td>
                <td className="px-4 py-3 font-semibold text-content-strong">{r.childName}</td>
                <td className="px-4 py-3">
                  <div className="text-content-body">{r.parentName}</div>
                  <a href={`https://wa.me/${whatsappDigits(r.phone)}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                    className="text-su-xs text-accent font-semibold hover:underline">{r.phone}</a>
                </td>
                <td className="px-4 py-3"><BandPill r={r} /> <span className="text-su-xs text-content-muted ml-1">{r.cefr}</span></td>
                <td className="px-4 py-3 text-content-body">{confianca(r)}%</td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  {r.leadId ? (
                    <span className="inline-flex items-center gap-1 text-su-xs font-semibold text-success-fg"><Check size={14} /> Nos Leads</span>
                  ) : (
                    <button onClick={() => criarLead(r)} disabled={salvandoLead === r.id}
                      className="px-3 py-1.5 rounded-su-sm border border-strong bg-surface-card text-su-xs font-semibold text-content-body hover:bg-gr-50 inline-flex items-center gap-1.5 disabled:opacity-50">
                      <UserPlus size={14} /> Adicionar aos Leads
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {atual && (
        <Relatorio r={atual} onClose={() => setAberto(null)} onLead={() => criarLead(atual)} salvandoLead={salvandoLead === atual.id}
          onNotas={(n) => salvarNotas(atual, n)} onExcluir={role === 'admin' ? () => excluir(atual) : null} />
      )}
      <ConfirmDialog {...confirmState} onConfirm={handleConfirm} onCancel={handleCancel} />
    </div>
  );
}

function Relatorio({ r, onClose, onLead, salvandoLead, onNotas, onExcluir }) {
  const b = banda(r);
  const [notas, setNotas] = useState(r.notas || '');
  const minutos = Math.round((r.durationMs || 0) / 6000) / 10;
  const firme = confianca(r) >= 70;
  const alternativa = (r.probs || []).map((p, i) => ({ p, i })).filter((x) => x.i !== r.bandIndex).sort((x, y) => y.p - x.p)[0];

  return (
    <div className="fixed inset-0 z-50 bg-ink-50 flex items-start justify-center overflow-y-auto p-4" onClick={onClose}>
      <div className="w-full max-w-3xl my-8 rounded-su-lg bg-surface-card shadow-card-lg p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Placement test Kids · {quando(r.createdAt)}</p>
            <h3 className="font-display font-bold text-xl text-content-strong">{r.childName}</h3>
            <p className="text-su-sm text-content-muted">
              Responsável: {r.parentName} · <a className="text-accent font-semibold hover:underline" href={`https://wa.me/${whatsappDigits(r.phone)}`} target="_blank" rel="noreferrer">{r.phone}</a>
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1 rounded-su-sm hover:bg-gr-100"><X size={20} /></button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-su-md p-5" style={{ background: b.bg, color: b.fg }}>
            <p className="text-su-xs font-semibold uppercase tracking-caps opacity-80">Turma recomendada</p>
            <p className="font-display font-extrabold text-2xl mt-1">{r.band}</p>
            <p className="text-su-sm opacity-90">{r.cefr}</p>
            {r.position && <p className="mt-3 inline-block rounded-pill px-3 py-1 text-su-xs font-semibold bg-gr-white" style={{ color: 'var(--ink)' }}>Entrar no {r.position}</p>}
          </div>
          <div className="rounded-su-md border border-subtle p-4">
            <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted mb-2">Probabilidade por turma</p>
            {PLACEMENT_BANDS.map((x, i) => (
              <div key={x.book} className="flex items-center gap-2 my-1.5 text-su-xs">
                <span className="w-40 shrink-0 font-semibold text-content-strong">{x.book}</span>
                <span className="flex-1 h-2 rounded-pill bg-gr-100 overflow-hidden">
                  <span className="block h-full rounded-pill" style={{ width: `${Math.round((r.probs?.[i] || 0) * 100)}%`, background: x.bg, boxShadow: i === 4 ? 'inset 0 0 0 1px var(--su-blue-700)' : undefined }} />
                </span>
                <span className="w-9 text-right text-content-muted">{Math.round((r.probs?.[i] || 0) * 100)}%</span>
              </div>
            ))}
            <p className="text-su-xs text-content-muted mt-2">
              {firme ? 'Resultado firme.' : `Na fronteira: considere também ${PLACEMENT_BANDS[alternativa?.i]?.book} (${Math.round((alternativa?.p || 0) * 100)}%). Converse com a criança antes de decidir.`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(PLACEMENT_SKILLS).map(([k, nome]) => (
            <div key={k} className="rounded-su-md border border-subtle p-3">
              <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">{nome}</p>
              <p className="font-display font-bold text-lg text-content-strong">{r.skills?.[k]?.ok ?? 0}/{r.skills?.[k]?.n ?? 0}</p>
            </div>
          ))}
        </div>
        <p className="text-su-xs text-content-muted">
          θ = {Number(r.theta).toFixed(2)} · erro-padrão {Number(r.se).toFixed(2)} · {r.nCorrect}/{r.nItems} acertos · {minutos} min
        </p>

        <div>
          <label className="block text-su-sm font-semibold text-content-strong mb-1" htmlFor="pl-notas">Observações</label>
          <textarea id="pl-notas" rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} onBlur={() => onNotas(notas)}
            placeholder="Conversa com o responsável, speaking, turma escolhida…"
            className="w-full rounded-su-sm border border-strong p-3 text-su-sm focus:outline-none focus:border-focus focus:shadow-ring-accent" />
        </div>

        <details className="rounded-su-md border border-subtle">
          <summary className="cursor-pointer px-4 py-3 text-su-sm font-semibold text-content-strong">Respostas ({r.responses?.length || 0})</summary>
          <table className="w-full text-su-xs">
            <tbody>
              {(r.responses || []).map((x, i) => (
                <tr key={`${x.id}-${i}`} className="border-t border-subtle">
                  <td className="px-3 py-1.5 text-content-muted">{i + 1}</td>
                  <td className="px-3 py-1.5 text-content-body">{x.id} · {x.q}</td>
                  <td className="px-3 py-1.5 text-content-muted">{PLACEMENT_SKILLS[x.s]}</td>
                  <td className={`px-3 py-1.5 font-semibold ${x.ok ? 'text-success-fg' : 'text-danger-fg'}`}>{x.ok ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {r.leadId ? (
            <span className="inline-flex items-center gap-1 text-su-sm font-semibold text-success-fg"><Check size={16} /> Já está nos Leads</span>
          ) : (
            <button onClick={onLead} disabled={salvandoLead}
              className="px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover flex items-center gap-2 disabled:opacity-50">
              <UserPlus size={15} /> Adicionar aos Leads
            </button>
          )}
          <a href={`https://wa.me/${whatsappDigits(r.phone)}`} target="_blank" rel="noreferrer"
            className="px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50">
            <MessageCircle size={15} /> WhatsApp
          </a>
          {onExcluir && (
            <button onClick={onExcluir} className="ml-auto px-3 py-2 rounded-su-sm text-su-sm font-semibold text-danger-fg hover:bg-danger-bg flex items-center gap-1.5">
              <Trash2 size={15} /> Excluir
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
