import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { Check, Users } from 'lucide-react';
import { db } from '../../firebase';
import { turmasParaFaixa } from '../../utils/placementTurmas';

/** Turmas da escola (coleção `turmas`), em tempo real, cruas (com curso/book). */
function useTurmasDaEscolaPlacement() {
  const [turmas, setTurmas] = useState([]);
  useEffect(() => onSnapshot(collection(db, 'turmas'),
    (snap) => setTurmas(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => console.error('[TurmasSugeridas]', err)), []);
  return turmas;
}

function Lista({ titulo, lista, indicada, onIndicar }) {
  return (
    <div>
      <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted mb-2">{titulo}</p>
      {lista.length === 0 && (
        <p className="text-su-sm text-content-muted rounded-su-md border border-dashed border-strong p-3">
          Nenhuma turma em andamento neste nível. Dá para abrir uma turma nova ou oferecer aula VIP.
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        {lista.map((t) => {
          const escolhida = indicada === t.id;
          return (
            <div key={t.id} className={`rounded-su-md border p-3 flex flex-col gap-1 ${escolhida ? 'border-focus shadow-ring-accent' : 'border-subtle'}`}>
              <p className="font-semibold text-content-strong text-su-sm">{t.nome || 'Turma sem nome'}</p>
              <p className="text-su-xs text-content-muted">{[t.nivel, t.professor].filter(Boolean).join(' · ')}</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className={`inline-flex items-center gap-1 text-su-xs font-semibold ${t.vagas === 0 ? 'text-danger-fg' : 'text-success-fg'}`}>
                  <Users size={13} /> {t.alunos}/{t.max} · {t.vagas === 0 ? 'lotada' : `${t.vagas} vaga${t.vagas === 1 ? '' : 's'}`}
                </span>
                {escolhida ? (
                  <span className="inline-flex items-center gap-1 text-su-xs font-semibold text-accent"><Check size={14} /> Indicada</span>
                ) : (
                  <button onClick={() => onIndicar(t)} className="px-2.5 py-1 rounded-su-sm border border-strong text-su-xs font-semibold text-content-body hover:bg-gr-50">
                    Indicar esta turma
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * No relatório do placement: turmas em andamento que servem para o resultado
 * (e para a turma alternativa, quando o resultado está na fronteira).
 */
export default function TurmasSugeridas({ r, bands, alternativa, firme, onIndicar }) {
  const turmas = useTurmasDaEscolaPlacement();
  const b = bands[r.bandIndex] || bands[0];
  const principal = useMemo(() => turmasParaFaixa(turmas, b.turmas), [turmas, b]);
  const alt = !firme && alternativa ? bands[alternativa.i] : null;
  const segunda = useMemo(() => (alt ? turmasParaFaixa(turmas, alt.turmas).filter((t) => !principal.some((p) => p.id === t.id)) : []), [turmas, alt, principal]);

  return (
    <div className="rounded-su-md border border-subtle p-4 space-y-4">
      <Lista titulo={`Turmas em andamento · ${b.book} (${b.cefr})`} lista={principal} indicada={r.turmaId} onIndicar={onIndicar} />
      {alt && <Lista titulo={`Também pode servir · ${alt.book} (${alt.cefr})`} lista={segunda} indicada={r.turmaId} onIndicar={onIndicar} />}
    </div>
  );
}
