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
import TurmasSugeridas from '../components/placement/TurmasSugeridas';
import {
  PLACEMENT_COLLECTION, PLACEMENT_TESTS, PLACEMENT_SKILLS, placementPath, testeDo, nomeAluno, whatsappDigits,
  porEtapas, confiancaDe, resultadoFirme,
} from '../constants/placement';
import DesempenhoEtapas from '../components/placement/DesempenhoEtapas';

const col = (name) => collection(db, 'artifacts', APP_ID, 'public', 'data', name);
const ref = (id) => doc(db, 'artifacts', APP_ID, 'public', 'data', PLACEMENT_COLLECTION, id);

const quando = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  if (!d) return '—';
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
const banda = (r) => testeDo(r).bands[r?.bandIndex] || testeDo(r).bands[0];
const confianca = confiancaDe;
const notaDe = (r, b) => (porEtapas(r) ? (r.ceiling ? b.notaTeto : b.nota) : (b.notaV1 || b.nota));

function BandPill({ r }) {
  const b = banda(r);
  return (
    <span className="inline-flex items-center rounded-pill px-2.5 py-1 text-su-xs font-semibold whitespace-nowrap" style={{ background: b.bg, color: b.fg }}>
      {b.book}
    </span>
  );
}

function LinkCard({ t, toastMsg }) {
  const link = `${window.location.origin}${placementPath(t.id)}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); toastMsg('Link copiado.'); }
    catch { toastMsg(link); }
  };
  return (
    <section className="rounded-su-md border border-subtle bg-surface-card p-5 shadow-card flex flex-col gap-3">
      <div>
        <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Link · {t.nome}</p>
        <p className="mt-1 font-display font-bold text-content-strong break-all">{link}</p>
        <p className="text-su-sm text-content-muted">{t.resumo}</p>
      </div>
      <div className="flex flex-wrap gap-2 mt-auto">
        <button onClick={copiar} className="px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover flex items-center gap-2">
          <Copy size={15} /> Copiar link
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${t.msg} ${link}`)}`} target="_blank" rel="noreferrer"
          className="px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50">
          <MessageCircle size={15} /> WhatsApp
        </a>
        <a href={placementPath(t.id)} target="_blank" rel="noreferrer"
          className="px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50">
          <ExternalLink size={15} /> Abrir
        </a>
      </div>
    </section>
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
  const [filtro, setFiltro] = useState('todos');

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
    return lista
      .filter((r) => filtro === 'todos' || (filtro === 'novos' ? r.status === 'novo' : (r.test || 'kids') === filtro))
      .filter((r) => !t || `${nomeAluno(r)} ${r.parentName} ${r.phone}`.toLowerCase().includes(t));
  }, [lista, busca, filtro]);
  const novos = lista.filter((r) => r.status === 'novo').length;

  // Abriu o relatório → deixa de ser "novo" (some do aviso do Dashboard).
  const abrir = (r) => {
    setAberto(r.id);
    if (r.status === 'novo') updateDoc(ref(r.id), { status: 'visto' }).catch((err) => console.error('[PlacementTests]', err));
  };

  const atual = aberto ? lista.find((r) => r.id === aberto) : null;

  const criarLead = async (r) => {
    if (r.leadId) return;
    setSalvandoLead(r.id);
    try {
      const b = banda(r);
      const t = testeDo(r);
      const nome = nomeAluno(r);
      const data = new Date((r.createdAt?.toMillis?.() ?? Date.now())).toLocaleDateString('pt-BR');
      const lead = await addDoc(col('leads'), {
        name: nome,
        contact: r.parentName ? `${r.parentName} · ${r.phone}` : r.phone,
        interest: t.interest,
        level: b.nivelLead,
        status: 'novo',
        notes: `Placement test ${t.nome} (${data}): ${b.book} · ${r.cefr}${r.ceiling ? " ou acima (confirmar em conversa)" : ""}${r.position ? ` · ${r.position}` : ''}.${r.parentName ? ` Responsável: ${r.parentName}.` : ''}${r.selfLevel ? ` Disse que o inglês está: ${r.selfLevel}.` : ''}${r.turmaNome ? ` Turma indicada: ${r.turmaNome}.` : ''}`,
        source: r.source || `placement-${t.id}`,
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

  const indicarTurma = async (r, t) => {
    try { await updateDoc(ref(r.id), { turmaId: t.id, turmaNome: t.nome || '' }); toastMsg(`Turma indicada: ${t.nome}`); }
    catch (err) { console.error(err); toastMsg('Erro ao indicar a turma.'); }
  };

  const salvarNotas = async (r, notas) => {
    if ((r.notas || '') === notas) return;
    try { await updateDoc(ref(r.id), { notas }); toastMsg('Observações salvas.'); }
    catch (err) { console.error(err); toastMsg('Erro ao salvar as observações.'); }
  };

  const excluir = async (r) => {
    const ok = await requestConfirm({
      title: 'Excluir resultado?',
      message: `Excluir o placement test de ${nomeAluno(r)}? O lead, se já foi criado, continua nos Leads.`,
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    try { await deleteDoc(ref(r.id)); setAberto(null); toastMsg('Resultado excluído.'); }
    catch (err) { console.error(err); toastMsg('Erro ao excluir.'); }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      {/* Links para mandar aos alunos / responsáveis */}
      <div className="grid md:grid-cols-2 gap-4">
        {Object.values(PLACEMENT_TESTS).map((t) => <LinkCard key={t.id} t={t} toastMsg={toastMsg} />)}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2">
        {[['todos', 'Todos'], ['novos', `Novos${novos ? ` (${novos})` : ''}`], ...Object.values(PLACEMENT_TESTS).map((t) => [t.id, t.nome])].map(([id, nome]) => (
          <button key={id} onClick={() => setFiltro(id)}
            className={`px-3 py-1.5 rounded-pill text-su-sm font-semibold border ${filtro === id ? 'bg-accent text-white border-transparent' : 'bg-surface-card text-content-body border-strong hover:bg-gr-50'}`}>
            {nome}
          </button>
        ))}
      </div>

      {/* Resumo + busca */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por aluno, responsável ou telefone"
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
              <th className="px-4 py-3 font-semibold">Aluno</th>
              <th className="px-4 py-3 font-semibold">Contato</th>
              <th className="px-4 py-3 font-semibold">Turma recomendada</th>
              <th className="px-4 py-3 font-semibold">Confiança</th>
              <th className="px-4 py-3 font-semibold text-right">Leads</th>
            </tr>
          </thead>
          <tbody>
            {carregando && <tr><td colSpan={6} className="px-4 py-8 text-center text-content-muted">Carregando…</td></tr>}
            {!carregando && filtrada.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-content-muted">Nenhum placement test aqui ainda. Mande um dos links acima.</td></tr>
            )}
            {filtrada.map((r) => (
              <tr key={r.id} onClick={() => abrir(r)} className="border-b border-subtle last:border-0 hover:bg-gr-50 cursor-pointer">
                <td className="px-4 py-3 text-content-muted whitespace-nowrap">{quando(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-content-strong">{nomeAluno(r)}</div>
                  <span className="text-su-xs text-content-muted">{testeDo(r).nome}</span>
                  {r.status === 'novo' && <span className="ml-2 rounded-pill px-2 py-0.5 text-su-xs font-semibold bg-accent text-white">Novo</span>}
                </td>
                <td className="px-4 py-3">
                  {r.parentName && <div className="text-content-body">{r.parentName}</div>}
                  <a href={`https://wa.me/${whatsappDigits(r.phone)}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                    className="text-su-xs text-accent font-semibold hover:underline">{r.phone}</a>
                </td>
                <td className="px-4 py-3"><BandPill r={r} /> <span className="text-su-xs text-content-muted ml-1">{r.cefr}</span>
                  {r.ceiling && <span className="ml-1 rounded-pill px-2 py-0.5 text-su-xs font-semibold bg-warning-bg text-warning-fg">Teto: conversar</span>}
                  {r.turmaNome && <div className="text-su-xs text-content-muted mt-1">→ {r.turmaNome}</div>}</td>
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
          onNotas={(n) => salvarNotas(atual, n)} onIndicar={(t) => indicarTurma(atual, t)} onExcluir={role === 'admin' ? () => excluir(atual) : null} />
      )}
      <ConfirmDialog {...confirmState} onConfirm={handleConfirm} onCancel={handleCancel} />
    </div>
  );
}

function Relatorio({ r, onClose, onLead, salvandoLead, onNotas, onIndicar, onExcluir }) {
  const b = banda(r);
  const bands = testeDo(r).bands;
  const [notas, setNotas] = useState(r.notas || '');
  const minutos = Math.round((r.durationMs || 0) / 6000) / 10;
  const firme = resultadoFirme(r);
  const v2 = porEtapas(r);
  const nota = notaDe(r, b);
  const alternativa = (r.probs || []).map((p, i) => ({ p, i })).filter((x) => x.i !== r.bandIndex).sort((x, y) => y.p - x.p)[0];

  return (
    <div className="fixed inset-0 z-50 bg-ink-50 flex items-start justify-center overflow-y-auto p-4" onClick={onClose}>
      <div className="w-full max-w-3xl my-8 rounded-su-lg bg-surface-card shadow-card-lg p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Placement test {testeDo(r).nome} · {quando(r.createdAt)}</p>
            <h3 className="font-display font-bold text-xl text-content-strong">{nomeAluno(r)}</h3>
            <p className="text-su-sm text-content-muted">
              {r.parentName ? `Responsável: ${r.parentName} · ` : ''}{r.selfLevel ? `Disse: “${r.selfLevel}” · ` : ''}<a className="text-accent font-semibold hover:underline" href={`https://wa.me/${whatsappDigits(r.phone)}`} target="_blank" rel="noreferrer">{r.phone}</a>
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1 rounded-su-sm hover:bg-gr-100"><X size={20} /></button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-su-md p-5" style={{ background: b.bg, color: b.fg }}>
            <p className="text-su-xs font-semibold uppercase tracking-caps opacity-80">Turma recomendada</p>
            <p className="font-display font-extrabold text-2xl mt-1">{b.book}</p>
            <p className="text-su-sm opacity-90">{r.cefr}{r.ceiling ? ' ou acima' : ''}</p>
            {!v2 && r.position && <p className="mt-3 inline-block rounded-pill px-3 py-1 text-su-xs font-semibold bg-gr-white" style={{ color: 'var(--ink)' }}>Entrar no {r.position}</p>}
            {nota && <p className="mt-2 text-su-sm opacity-90">{nota}</p>}
          </div>
          {v2 ? <DesempenhoEtapas r={r} /> : (
          <div className="rounded-su-md border border-subtle p-4">
            <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted mb-2">Probabilidade por turma</p>
            {bands.map((x, i) => (
              <div key={x.book} className="flex items-center gap-2 my-1.5 text-su-xs">
                <span className="w-40 shrink-0 font-semibold text-content-strong">{x.book}</span>
                <span className="flex-1 h-2 rounded-pill bg-gr-100 overflow-hidden">
                  <span className="block h-full rounded-pill" style={{ width: `${Math.round((r.probs?.[i] || 0) * 100)}%`, background: x.bg, boxShadow: `inset 0 0 0 1px ${x.fg}` }} />
                </span>
                <span className="w-9 text-right text-content-muted">{Math.round((r.probs?.[i] || 0) * 100)}%</span>
              </div>
            ))}
            <p className="text-su-xs text-content-muted mt-2">
              {firme ? 'Resultado firme.' : `Na fronteira: considere também ${bands[alternativa?.i]?.book} (${Math.round((alternativa?.p || 0) * 100)}%). Converse com ${r.test === 'kids' || !r.test ? 'a criança' : 'o aluno'} antes de decidir.`}
            </p>
          </div>
          )}
        </div>

        <TurmasSugeridas r={r} bands={bands} alternativa={alternativa} firme={firme} onIndicar={onIndicar} />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(PLACEMENT_SKILLS).map(([k, nome]) => (
            <div key={k} className="rounded-su-md border border-subtle p-3">
              <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">{nome}</p>
              <p className="font-display font-bold text-lg text-content-strong">{r.skills?.[k]?.ok ?? 0}/{r.skills?.[k]?.n ?? 0}</p>
            </div>
          ))}
        </div>
        <p className="text-su-xs text-content-muted">
          {v2
            ? `${r.nCorrect}/${r.nItems} acertos · ${minutos} min respondendo${r.rule60 ? ` · mais alto com 60%: ${r.rule60}` : ''}`
            : `θ = ${Number(r.theta).toFixed(2)} · erro-padrão ${Number(r.se).toFixed(2)} · ${r.nCorrect}/${r.nItems} acertos · ${minutos} min`}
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
                  <td className="px-3 py-1.5 text-content-muted">{PLACEMENT_SKILLS[x.s]}{x.lv ? ` · ${x.lv}` : ''}</td>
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
