import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, orderBy, query, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { BookOpen, ChevronLeft, ChevronRight, BarChart3 } from 'lucide-react';
import DiarioDeClasse from '../components/aulas/DiarioDeClasse';
import RelatorioPedagogico from '../components/aulas/RelatorioPedagogico';
import { selectCls, iconBtnCls, MESES, plural } from '../components/aulas/estilos';

// ── Página principal ───────────────────────────────────────────────────────
const ABAS = [
  { id: 'diario', rotulo: 'Diário de classe', icone: <BookOpen size={16} aria-hidden="true" /> },
  { id: 'relatorio', rotulo: 'Relatório pedagógico', icone: <BarChart3 size={16} aria-hidden="true" /> },
];

export default function AulasAdmin() {
  const [aulas, setAulas] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [loading, setLoading] = useState(true);

  const hoje = new Date();
  const [filtroMes, setFiltroMes] = useState(hoje.getMonth() + 1);
  const [filtroAno, setFiltroAno] = useState(hoje.getFullYear());
  const [filtroProfessor, setFiltroProfessor] = useState('');
  const [filtroTurmaId, setFiltroTurmaId] = useState('');
  const [activeTab, setActiveTab] = useState('diario');

  useEffect(() => {
    const unsubAulas = onSnapshot(
      query(collection(db, 'aulas'), orderBy('data', 'desc')),
      (snap) => {
        setAulas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setLoading(false);
      }
    );
    getDocs(collection(db, 'turmas')).then(snap =>
      setTurmas(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    return unsubAulas;
  }, []);

  const navegar = (delta) => {
    let m = filtroMes + delta, a = filtroAno;
    if (m < 1) { m = 12; a--; }
    if (m > 12) { m = 1; a++; }
    setFiltroMes(m);
    setFiltroAno(a);
  };

  // Sempre inclui o ano atual e o selecionado: navegar com ‹ › não pode
  // deixar o select sem a opção que está valendo.
  const anos = useMemo(() => {
    const set = new Set(aulas.map(a => Number(a.data?.slice(0, 4))).filter(Boolean));
    set.add(new Date().getFullYear());
    set.add(filtroAno);
    return [...set].sort((a, b) => b - a);
  }, [aulas, filtroAno]);

  // Aulas do mês escolhido (base das duas abas)
  const aulasDoPeriodo = useMemo(() => {
    const prefixo = `${filtroAno}-${String(filtroMes).padStart(2, '0')}`;
    return aulas.filter(a => a.data?.startsWith(prefixo));
  }, [aulas, filtroMes, filtroAno]);

  const aulasPorTurma = useMemo(() => {
    const n = {};
    aulasDoPeriodo.forEach(a => { if (a.turmaId) n[a.turmaId] = (n[a.turmaId] || 0) + 1; });
    return n;
  }, [aulasDoPeriodo]);

  // Turmas agrupadas pelo professor da própria turma (antes o vínculo era pelo
  // primeiro nome com "includes", e "Ana" também trazia as turmas da "Mariana").
  const grupos = useMemo(() => {
    const porProf = {};
    turmas.forEach(t => {
      const prof = t.professor || 'Sem professor';
      if (!porProf[prof]) porProf[prof] = [];
      porProf[prof].push(t);
    });
    return Object.entries(porProf)
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([professor, lista]) => ({
        professor,
        turmas: lista.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')),
      }));
  }, [turmas]);

  // Com professor escolhido, só as turmas dele (todas, mesmo sem aula no mês);
  // sem professor, os atalhos mostram só as turmas que tiveram aula.
  const turmasDoProfessor = useMemo(() =>
    filtroProfessor ? (grupos.find(g => g.professor === filtroProfessor)?.turmas || []) : null
  , [grupos, filtroProfessor]);

  const atalhos = useMemo(() =>
    turmasDoProfessor || grupos.flatMap(g => g.turmas).filter(t => aulasPorTurma[t.id] > 0)
  , [turmasDoProfessor, grupos, aulasPorTurma]);

  const escolherProfessor = (prof) => {
    setFiltroProfessor(prof);
    setFiltroTurmaId('');
  };

  // Escolher a turma direto (sem professor) também preenche o professor
  const escolherTurma = (id) => {
    setFiltroTurmaId(id);
    const t = turmas.find(x => x.id === id);
    if (t) setFiltroProfessor(t.professor || 'Sem professor');
  };

  const rotuloTurma = (t) => {
    const n = aulasPorTurma[t.id] || 0;
    return `${t.nome} · ${n > 0 ? plural(n, 'aula', 'aulas') : 'sem aulas'}`;
  };

  const turmaInfo = useMemo(() =>
    turmas.find(t => t.id === filtroTurmaId) || null
  , [turmas, filtroTurmaId]);

  // O diário é da turma: inclui aula dada por professor substituto
  const aulasDaTurma = useMemo(() =>
    filtroTurmaId ? aulasDoPeriodo.filter(a => a.turmaId === filtroTurmaId) : []
  , [aulasDoPeriodo, filtroTurmaId]);

  const mesLabel = `${MESES[filtroMes - 1]}/${filtroAno}`;

  if (loading) {
    return <p className="py-6 text-su-sm text-content-muted">Carregando aulas…</p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-xl text-content-strong">Aulas</h2>
        <p className="text-su-sm text-content-muted">Diário de classe por turma e relatório pedagógico por professor</p>
      </div>

      <div role="tablist" aria-label="Seções de aulas" className="flex gap-1 border-b border-subtle overflow-x-auto">
        {ABAS.map(({ id, rotulo, icone }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`aba-${id}`}
            aria-selected={activeTab === id}
            aria-controls={`painel-${id}`}
            onClick={() => setActiveTab(id)}
            className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-su-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-ring-accent ${
              activeTab === id ? 'border-accent text-accent' : 'border-transparent text-content-muted hover:text-content-body'
            }`}
          >
            {icone} {rotulo}
          </button>
        ))}
      </div>

      {/* Filtros: o período fica sempre no mesmo lugar; a turma só no diário */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="group" aria-label="Período">
          <button type="button" onClick={() => navegar(-1)} className={iconBtnCls} aria-label="Mês anterior">
            <ChevronLeft size={18} />
          </button>
          <select value={filtroMes} onChange={e => setFiltroMes(Number(e.target.value))} className={selectCls} aria-label="Mês">
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select value={filtroAno} onChange={e => setFiltroAno(Number(e.target.value))} className={selectCls} aria-label="Ano">
            {anos.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <button type="button" onClick={() => navegar(1)} className={iconBtnCls} aria-label="Próximo mês">
            <ChevronRight size={18} />
          </button>
        </div>

        {activeTab === 'diario' && (
          <>
            <span className="hidden sm:block h-6 w-px bg-gr-200 mx-1" aria-hidden="true" />
            <select
              value={filtroProfessor}
              onChange={e => escolherProfessor(e.target.value)}
              className={`${selectCls} min-w-0 flex-1 sm:flex-none sm:min-w-[12rem]`}
              aria-label="Professor"
            >
              <option value="">Todos os professores</option>
              {grupos.map(g => <option key={g.professor} value={g.professor}>{g.professor}</option>)}
            </select>
            <select
              value={filtroTurmaId}
              onChange={e => escolherTurma(e.target.value)}
              className={`${selectCls} min-w-0 flex-1 sm:flex-none sm:min-w-[16rem]`}
              aria-label="Turma"
            >
              <option value="">Escolha a turma…</option>
              {turmasDoProfessor
                ? turmasDoProfessor.map(t => <option key={t.id} value={t.id}>{rotuloTurma(t)}</option>)
                : grupos.map(g => (
                  <optgroup key={g.professor} label={g.professor}>
                    {g.turmas.map(t => <option key={t.id} value={t.id}>{rotuloTurma(t)}</option>)}
                  </optgroup>
                ))}
            </select>
            {filtroTurmaId && (
              <button
                type="button"
                onClick={() => setFiltroTurmaId('')}
                className="text-su-xs font-semibold text-accent hover:underline"
              >
                Trocar turma
              </button>
            )}
          </>
        )}
      </div>

      {activeTab === 'relatorio' && (
        <div role="tabpanel" id="painel-relatorio" aria-labelledby="aba-relatorio">
          <RelatorioPedagogico aulasMes={aulasDoPeriodo} mesLabel={mesLabel} />
        </div>
      )}

      {activeTab === 'diario' && (
        <div role="tabpanel" id="painel-diario" aria-labelledby="aba-diario">
          {filtroTurmaId ? (
            <DiarioDeClasse turmaInfo={turmaInfo} aulasMes={aulasDaTurma} mesLabel={mesLabel} />
          ) : atalhos.length > 0 ? (
            <section className="space-y-3">
              <h3 className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">
                {filtroProfessor ? `Turmas de ${filtroProfessor}` : `Turmas com aula em ${mesLabel}`}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {atalhos.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => escolherTurma(t.id)}
                    className="text-left rounded-su-md border border-subtle bg-surface-card px-4 py-3 transition-[border-color,transform] duration-fast ease-out hover:border-strong active:scale-[0.98] focus:outline-none focus-visible:shadow-ring-accent"
                  >
                    <span className="block font-semibold text-content-strong">{t.nome}</span>
                    <span className="block text-su-sm text-content-muted">
                      {filtroProfessor ? '' : `${t.professor || 'Sem professor'} · `}
                      {aulasPorTurma[t.id] ? plural(aulasPorTurma[t.id], 'aula', 'aulas') : 'sem aulas'} em {MESES[filtroMes - 1].toLowerCase()}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center bg-surface-card rounded-su-md border border-subtle">
              <BookOpen size={32} className="mb-3 text-content-faint" aria-hidden="true" />
              <p className="font-display font-bold text-content-strong">Nenhuma aula registrada em {mesLabel}</p>
              <p className="text-su-sm text-content-muted mt-1">Use ‹ › para ver outro mês ou escolha a turma na lista.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
