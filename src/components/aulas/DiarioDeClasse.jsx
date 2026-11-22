import { useMemo, useRef } from 'react';
import { BookOpen, Printer } from 'lucide-react';
import { secondaryBtnCls, theadCls } from './estilos';
import { escaparHtml } from '../../utils/escaparHtml';

// ── Diário de Classe ───────────────────────────────────────────────────────
export default function DiarioDeClasse({ turmaInfo, aulasMes, mesLabel }) {
  const printRef = useRef();

  const datas = useMemo(() =>
    [...new Set(aulasMes.map(a => a.data).filter(Boolean))].sort()
  , [aulasMes]);

  const alunos = useMemo(() => {
    const map = {};
    aulasMes.forEach(aula => {
      (aula.chamadas || []).forEach(c => {
        const key = c.alunoId || c.alunoNome;
        if (!map[key]) map[key] = c.alunoNome || c.alunoId;
      });
    });
    return Object.entries(map)
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [aulasMes]);

  const aulaMap = useMemo(() => {
    const m = {};
    aulasMes.forEach(a => { if (a.data) m[a.data] = a; });
    return m;
  }, [aulasMes]);

  const getStatus = (alunoId, data) => {
    const aula = aulaMap[data];
    if (!aula) return null;
    const c = (aula.chamadas || []).find(c => (c.alunoId || c.alunoNome) === alunoId);
    if (!c?.status) return null;
    // Normaliza: ChamadaForm salva 'justificada', o diário espera 'falta-justificada'
    return c.status === 'justificada' ? 'falta-justificada' : c.status;
  };

  const resumoAluno = (alunoId) => {
    let presencas = 0, faltas = 0, justificadas = 0;
    datas.forEach(data => {
      const s = getStatus(alunoId, data);
      if (s === 'presente') presencas++;
      else if (s === 'falta-justificada') justificadas++;
      else if (s === 'falta') faltas++;
    });
    return { presencas, faltas, justificadas };
  };

  const handlePrint = () => {
    const content = printRef.current.innerHTML;
    const win = window.open('', '_blank');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/>
      <title>Diário de Classe — ${escaparHtml(turmaInfo?.nome)} — ${escaparHtml(mesLabel)}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;font-size:11px;color:#0f172a;padding:16px}
        .info-grid{display:grid;grid-template-columns:1fr 1fr;border:1px solid #cbd5e1;margin-bottom:16px}
        .info-cell{padding:6px 10px;border:1px solid #cbd5e1}
        .info-label{font-weight:700;margin-right:4px}
        table{width:100%;border-collapse:collapse;margin-bottom:16px}
        th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:center}
        th{background:#f1f5f9;font-weight:700;font-size:10px}
        td.nome{text-align:left}
        .p{color:#16a34a;font-weight:700}
        .f{color:#dc2626;font-weight:700}
        .fj{color:#d97706;font-weight:700}
        .sec-title{font-weight:700;background:#f1f5f9;padding:5px 8px;border:1px solid #cbd5e1;border-bottom:none}
        .content-row td{text-align:left;padding:5px 8px}
        .total{background:#f8fafc;font-weight:600}
      </style>
    </head><body>${content}</body></html>`);
    win.document.close();
    win.print();
  };

  const diaFormatado = (data) => new Date(data + 'T12:00:00').getDate();

  const infos = [
    ['Turma', turmaInfo?.nome, 'font-semibold text-content-strong'],
    ['Mês', mesLabel],
    ['Nível', turmaInfo?.nivel],
    ['Dia', turmaInfo?.dias],
    ['Professor', turmaInfo?.professor, 'font-semibold text-accent'],
    ['Horário', turmaInfo?.horario],
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" onClick={handlePrint} className={secondaryBtnCls}>
          <Printer size={16} aria-hidden="true" /> Imprimir diário
        </button>
      </div>

      <div ref={printRef} className="space-y-6">
        <div>
          {/* Info da turma (as classes info-* são usadas na impressão) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 bg-surface-card border border-subtle rounded-t-su-md overflow-hidden text-su-sm info-grid">
            {infos.map(([rotulo, valor, cls], i) => (
              <div
                key={rotulo}
                className={`px-4 py-2.5 flex gap-2 border-subtle info-cell ${i < infos.length - 2 ? 'border-b' : 'sm:border-b-0 border-b last:border-b-0'} ${i % 2 === 0 ? 'sm:border-r' : ''}`}
              >
                <span className="text-content-muted info-label">{rotulo}:</span>
                <span className={cls || 'text-content-body'}>{valor || '—'}</span>
              </div>
            ))}
          </div>

          {alunos.length === 0 && datas.length === 0 ? (
            <div className="border border-t-0 border-subtle rounded-b-su-md px-6 py-12 text-center bg-surface-card">
              <BookOpen size={32} className="mx-auto mb-3 text-content-faint" aria-hidden="true" />
              <p className="text-su-sm text-content-muted">Nenhuma aula registrada em {mesLabel} para esta turma.</p>
            </div>
          ) : (
            <>
              {/* Tabela de chamada */}
              <div className="overflow-x-auto bg-surface-card border border-t-0 border-subtle rounded-b-su-md">
                <table className="w-full text-su-sm border-collapse">
                  <thead className={theadCls}>
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold border-r border-subtle min-w-[180px]">Aluno</th>
                      {datas.map(data => (
                        <th key={data} className="px-3 py-2.5 font-semibold border-r border-subtle text-center min-w-[44px] tabular-nums">
                          {diaFormatado(data)}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 font-semibold text-center min-w-[56px] border-r border-subtle">Faltas</th>
                      <th className="px-3 py-2.5 font-semibold text-center min-w-[56px]">Freq.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    {alunos.map(aluno => {
                      const { presencas, faltas, justificadas } = resumoAluno(aluno.id);
                      const freq = datas.length > 0 ? Math.round((presencas / datas.length) * 100) : null;
                      return (
                        <tr key={aluno.id} className="hover:bg-surface-sunken">
                          <td className="px-4 py-2 text-content-strong border-r border-subtle nome">{aluno.nome}</td>
                          {datas.map(data => {
                            const s = getStatus(aluno.id, data);
                            return (
                              <td key={data} className="px-3 py-2 text-center border-r border-subtle">
                                {s === 'presente' && <span className="p font-bold text-success-fg">P</span>}
                                {s === 'falta' && <span className="f font-bold text-danger-fg">F</span>}
                                {s === 'falta-justificada' && <span className="fj font-bold text-warning-fg">FJ</span>}
                                {!s && <span className="text-content-faint text-su-xs">—</span>}
                              </td>
                            );
                          })}
                          <td className={`px-3 py-2 text-center font-semibold tabular-nums border-r border-subtle total ${faltas > 0 ? 'text-danger-fg' : 'text-content-muted'}`}>
                            {faltas}
                            {justificadas > 0 && <span className="text-warning-fg text-su-xs ml-1">(+{justificadas} FJ)</span>}
                          </td>
                          <td className={`px-3 py-2 text-center font-semibold tabular-nums total ${freq !== null && freq < 75 ? 'text-danger-fg' : 'text-success-fg'}`}>
                            {freq !== null ? `${freq}%` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Legenda */}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-su-xs text-content-muted mt-2 px-1">
                <span><span className="font-bold text-success-fg">P</span> presente</span>
                <span><span className="font-bold text-danger-fg">F</span> falta</span>
                <span><span className="font-bold text-warning-fg">FJ</span> falta justificada</span>
                <span className="sm:ml-auto">Frequência abaixo de 75% em vermelho</span>
              </div>
            </>
          )}
        </div>

        {(alunos.length > 0 || datas.length > 0) && (
          /* Conteúdo lecionado */
          <div className="bg-surface-card border border-subtle rounded-su-md overflow-hidden">
            <div className="px-4 py-3 border-b border-subtle sec-title">
              <span className="font-display font-bold text-content-strong">Conteúdo lecionado</span>
            </div>
            <table className="w-full text-su-sm border-collapse">
              <thead className={theadCls}>
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold border-r border-subtle w-28">Data</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Conteúdo</th>
                  <th className="text-left px-4 py-2.5 font-semibold border-l border-subtle w-64 hidden md:table-cell">Observações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {datas.map(data => {
                  const aula = aulaMap[data];
                  const dataFmt = data.split('-').reverse().join('/');
                  return (
                    <tr key={data} className="content-row">
                      <td className="px-4 py-2.5 text-content-body font-semibold border-r border-subtle whitespace-nowrap tabular-nums">{dataFmt}</td>
                      <td className="px-4 py-2.5 text-content-body">
                        {aula?.conteudo || <span className="text-content-faint italic text-su-xs">Sem registro</span>}
                      </td>
                      <td className="px-4 py-2.5 text-content-muted text-su-xs border-l border-subtle hidden md:table-cell">
                        {aula?.observacoes || ''}
                      </td>
                    </tr>
                  );
                })}
                {Array.from({ length: Math.max(0, 6 - datas.length) }).map((_, i) => (
                  <tr key={`empty-${i}`} className="content-row">
                    <td className="px-4 py-3 border-r border-subtle">&nbsp;</td>
                    <td className="px-4 py-3"></td>
                    <td className="px-4 py-3 border-l border-subtle hidden md:table-cell"></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
