import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { GraduationCap, ChevronRight } from 'lucide-react';
import { db } from '../../firebase';
import { APP_ID } from '../../utils/constants';
import { usePage } from '../../hooks/useSelectors';
import { PLACEMENT_COLLECTION, nomeAluno, testeDo } from '../../constants/placement';

/**
 * Aviso no topo do Dashboard (admin e secretaria): placement tests que
 * chegaram e ainda não foram abertos. Some quando todos forem vistos na aba.
 */
export default function PlacementAviso() {
  const { setPage } = usePage();
  const [novos, setNovos] = useState([]);

  useEffect(() => {
    const q = query(collection(db, 'artifacts', APP_ID, 'public', 'data', PLACEMENT_COLLECTION), where('status', '==', 'novo'));
    return onSnapshot(q, (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setNovos(docs);
    }, (err) => console.error('[PlacementAviso]', err));
  }, []);

  if (!novos.length) return null;
  const [ultimo] = novos;
  const teto = novos.filter((r) => r.ceiling).length;
  return (
    <button type="button" onClick={() => setPage('placement')}
      className="w-full text-left rounded-su-md border border-subtle bg-surface-card shadow-card p-4 flex items-center gap-4 hover:bg-gr-50 transition-colors">
      <span className="shrink-0 w-11 h-11 rounded-pill bg-accent text-white flex items-center justify-center"><GraduationCap size={20} /></span>
      <span className="flex-1 min-w-0">
        <span className="block font-display font-bold text-content-strong">
          {novos.length === 1 ? 'Novo resultado de placement test' : `${novos.length} novos resultados de placement test`}
        </span>
        <span className="block text-su-sm text-content-muted truncate">
          {nomeAluno(ultimo)} · {testeDo(ultimo).nome} · {(testeDo(ultimo).bands[ultimo.bandIndex] || {}).book || ultimo.band} ({ultimo.cefr}){novos.length > 1 ? ` e mais ${novos.length - 1}` : ''}
        </span>
        {teto > 0 && (
          <span className="mt-1 inline-block rounded-pill px-2 py-0.5 text-su-xs font-semibold bg-warning-bg text-warning-fg">
            {teto === 1 ? '1 aluno bateu no teto do teste: marcar conversa' : `${teto} alunos bateram no teto do teste: marcar conversa`}
          </span>
        )}
      </span>
      <span className="shrink-0 text-su-sm font-semibold text-accent flex items-center gap-1">Ver resultados <ChevronRight size={16} /></span>
    </button>
  );
}
