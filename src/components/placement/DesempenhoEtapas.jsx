// Relatório do teste por etapas (Adults v2+): etapa alcançada, acertos por
// nível e a confiança calculada pelo teste, com os motivos.
import { TriangleAlert } from 'lucide-react';

const NIVEIS = ['A1', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];
const ETAPAS = 3;

export default function DesempenhoEtapas({ r }) {
  const niveis = NIVEIS.filter((l) => r.levelStats?.[l]?.n);
  const acc = r.stageAcc || [];
  return (
    <div className="rounded-su-md border border-subtle p-4 space-y-3">
      <div>
        <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Etapas</p>
        <p className="text-su-sm text-content-body mt-1">
          Começou em <b>{r.startLevel || '—'}</b>{r.selfLevel ? ` (disse “${r.selfLevel}”)` : ''} e chegou à <b>Etapa {r.stage} de {ETAPAS}</b>.
        </p>
        <div className="flex gap-1.5 mt-2">
          {Array.from({ length: ETAPAS }, (_, i) => (
            <span key={i} className={`flex-1 rounded-su-sm px-2 py-1 text-su-xs font-semibold text-center ${i < r.stage ? 'bg-info-bg text-info-fg' : 'bg-gr-100 text-content-muted'}`}>
              Etapa {i + 1}{i < r.stage && acc[i] != null ? ` · ${Math.round(acc[i] * 100)}%` : ''}
            </span>
          ))}
        </div>
      </div>

      <div>
        <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted mb-1">Acertos por nível</p>
        {niveis.map((l) => {
          const x = r.levelStats[l];
          const p = Math.round((x.ok / x.n) * 100);
          return (
            <div key={l} className="flex items-center gap-2 my-1 text-su-xs">
              <span className="w-9 shrink-0 font-semibold text-content-strong">{l}</span>
              <span className="flex-1 h-2 rounded-pill bg-gr-100 overflow-hidden">
                <span className={`block h-full rounded-pill ${p >= 60 ? 'bg-success' : 'bg-warning'}`} style={{ width: `${p}%` }} />
              </span>
              <span className="w-16 text-right text-content-muted">{x.ok}/{x.n} · {p}%</span>
            </div>
          );
        })}
      </div>

      <div>
        <p className="text-su-xs font-semibold uppercase tracking-caps text-content-muted">Confiança</p>
        <p className="text-su-sm text-content-body mt-1">
          <b>{r.confidence}%</b> de chance de o nível ser {r.cefr}{r.ceiling ? ' ou acima' : ''}; <b>{r.confNear}%</b> de ser ele ou um vizinho.
        </p>
        <ul className="mt-1 list-disc pl-5 text-su-xs text-content-muted space-y-0.5">
          {(r.confFactors || []).map((f) => <li key={f}>{f}</li>)}
        </ul>
      </div>

      {r.ceiling && (
        <p className="flex items-start gap-2 rounded-su-sm bg-warning-bg text-warning-fg p-2 text-su-xs font-semibold">
          <TriangleAlert size={15} className="shrink-0 mt-0.5" /> Bateu no teto do teste: marcar conversa (speaking) com prioridade.
        </p>
      )}
    </div>
  );
}
