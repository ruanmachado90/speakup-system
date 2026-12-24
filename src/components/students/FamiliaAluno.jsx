import { useContext, useState } from 'react';
import { Users, UserPlus, Link2, Unlink, AlertTriangle } from 'lucide-react';
import { DataContext } from '../../context/DataContext';
import { useUI } from '../../context/UIContext';
import { irmaosVinculados, sugestoesDeIrmaos, vincular, desvincular, vencimentosDaFamilia, dadosParaIrmao } from '../../utils/familia';
import { gravarFamilia } from '../../utils/handlersFamilia';

const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

/**
 * Família na ficha do aluno (23/12/2026, utils/familia.js): irmãos vinculados,
 * prováveis irmãos para vincular, aviso de vencimentos diferentes e
 * "Matricular irmão" com o responsável já preenchido.
 */
export default function FamiliaAluno({ aluno: inicial }) {
  const { students = [], payments = [] } = useContext(DataContext) || {};
  const { toastMsg, setModal } = useUI();
  const [ocupado, setOcupado] = useState(false);
  // A ficha abre com uma cópia do aluno; o vínculo muda enquanto ela está aberta.
  const aluno = students.find((s) => s.id === inicial?.id) || inicial;
  if (!aluno?.id) return null;

  const irmaos = irmaosVinculados(aluno, students);
  const sugestoes = sugestoesDeIrmaos(aluno, students);
  const venc = vencimentosDaFamilia([aluno, ...irmaos.filter((s) => s.status !== 'cancelado')], payments);

  const gravar = async (mudancas, sucesso) => {
    setOcupado(true);
    try { await gravarFamilia(mudancas); toastMsg(sucesso); } catch (e) { toastMsg(`Não foi possível salvar: ${e.message}`); } finally { setOcupado(false); }
  };

  return (
    <section className="space-y-3 rounded-su-lg border border-subtle bg-surface-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Users size={16} className="text-content-muted" aria-hidden="true" />
        <h4 className="font-display text-su-sm font-bold text-content-strong">Família</h4>
        <span className="text-su-xs text-content-muted">irmãos com o mesmo responsável</span>
        <button type="button" className={`${btn} ml-auto`} onClick={() => setModal({ open: true, type: 'student', data: dadosParaIrmao(aluno, payments) })}>
          <UserPlus size={14} aria-hidden="true" /> Matricular irmão
        </button>
      </div>

      {irmaos.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {irmaos.map((s) => (
            <li key={s.id} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
              {s.name}{s.course ? ` · ${s.course}` : ''}{s.status === 'cancelado' ? ' (cancelado)' : ''}
            </li>
          ))}
          <li>
            <button type="button" className={btn} disabled={ocupado}
              onClick={() => gravar(desvincular(aluno, students), `${aluno.name} saiu da família.`)}>
              <Unlink size={14} aria-hidden="true" /> Tirar {String(aluno.name || '').split(' ')[0]} da família
            </button>
          </li>
        </ul>
      ) : (
        <p className="text-su-sm text-content-muted">Nenhum irmão vinculado.</p>
      )}

      {venc.diferentes && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          Vencimentos em dias diferentes ({venc.dias.map((x) => `${x.aluno.name.split(' ')[0]} dia ${x.dia}`).join(', ')}).
          Iguale o dia no Financeiro para a família receber uma cobrança só.
        </p>
      )}

      {sugestoes.map(({ aluno: s, motivo }) => (
        <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 p-2 text-xs text-slate-700">
          <span>Possível irmão: <strong>{s.name}</strong> ({motivo})</span>
          <button type="button" className={`${btn} ml-auto`} disabled={ocupado}
            onClick={() => gravar(vincular(aluno, s, students), `${aluno.name} e ${s.name} vinculados como irmãos.`)}>
            <Link2 size={14} aria-hidden="true" /> Vincular
          </button>
        </div>
      ))}
    </section>
  );
}
