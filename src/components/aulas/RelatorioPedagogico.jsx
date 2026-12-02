import React, { useMemo, useState } from 'react';
import { BarChart3, AlertTriangle, Users, ChevronDown } from 'lucide-react';
import { KPI } from '..';
import { contarCanceladas, rotuloQuemCancelou } from '../../utils/agendaProfessor';
import { theadCls, pct, umaCasa, plural, freqTom, freqSituacao, freqAccent } from './estilos';

// ── Relatório Pedagógico ──────────────────────────────────────────────────
export default function RelatorioPedagogico({ aulasMes, mesLabel }) {
  const [expandedProf, setExpandedProf] = useState(null);

  const data = useMemo(() => {
    if (aulasMes.length === 0) return null;

    const byProf = {};
    aulasMes.forEach(aula => {
      const prof = aula.professor || 'Sem professor';
      if (!byProf[prof]) byProf[prof] = [];
      byProf[prof].push(aula);
    });

    const profStats = Object.entries(byProf).map(([nome, profAulas]) => {
      const realizadas = profAulas.filter(a => !a.status || a.status === 'realizada').length;
      const { canceladas, canceladasProf, canceladasAluno } = contarCanceladas(profAulas);
      const outros = profAulas.filter(a => a.status === 'feriado' || a.status === 'recesso').length;

      const chamadas = profAulas.flatMap(a => a.chamadas || []);
      const freqMedia = chamadas.length > 0
        ? (chamadas.filter(c => c.status === 'presente').length / chamadas.length) * 100
        : null;

      const turmaMap = {};
      profAulas.forEach(a => {
        const key = a.turmaId || a.turmaNome || '—';
        if (!turmaMap[key]) turmaMap[key] = { nome: a.turmaNome || key, aulas: [] };
        turmaMap[key].aulas.push(a);
      });

      const turmaStats = Object.values(turmaMap).map(({ nome: tNome, aulas: tAulas }) => {
        const tReal = tAulas.filter(a => !a.status || a.status === 'realizada').length;
        const tCham = tAulas.flatMap(a => a.chamadas || []);
        const tFreq = tCham.length > 0
          ? (tCham.filter(c => c.status === 'presente').length / tCham.length) * 100
          : null;

        const alunoMap = {};
        tAulas.forEach(a => {
          (a.chamadas || []).forEach(c => {
            const id = c.alunoId || c.alunoNome;
            if (!id) return;
            if (!alunoMap[id]) alunoMap[id] = { nome: c.alunoNome || id, p: 0, f: 0, fj: 0, total: 0 };
            alunoMap[id].total++;
            if (c.status === 'presente') alunoMap[id].p++;
            else if (c.status === 'justificada') alunoMap[id].fj++;
            else alunoMap[id].f++;
          });
        });

        const alunos = Object.values(alunoMap).map(al => ({
          ...al,
          freq: al.total > 0 ? (al.p / al.total) * 100 : null,
        }));

        return { nome: tNome, realizadas: tReal, ...contarCanceladas(tAulas), freq: tFreq, alunos };
      });

      return { nome, realizadas, canceladas, canceladasProf, canceladasAluno, outros, total: profAulas.length, freqMedia, turmaStats };
    }).sort((a, b) => b.realizadas - a.realizadas);

    const emRisco = [];
    profStats.forEach(prof => {
      prof.turmaStats.forEach(turma => {
        turma.alunos.forEach(al => {
          if (al.freq !== null && al.freq < 75) {
            emRisco.push({ nome: al.nome, turma: turma.nome, professor: prof.nome, freq: al.freq, faltas: al.f, total: al.total });
          }
        });
      });
    });
    emRisco.sort((a, b) => a.freq - b.freq);

    const totalReal = profStats.reduce((s, p) => s + p.realizadas, 0);
    const totalCanc = profStats.reduce((s, p) => s + p.canceladas, 0);
    const totalOut = profStats.reduce((s, p) => s + p.outros, 0);
    const totalAulas = aulasMes.length;
    const taxaReal = totalAulas > 0 ? (totalReal / totalAulas) * 100 : 0;
    const todasChamadas = aulasMes.flatMap(a => a.chamadas || []);
    const freqGeral = todasChamadas.length > 0
      ? (todasChamadas.filter(c => c.status === 'presente').length / todasChamadas.length) * 100
      : null;

    return { profStats, emRisco, totalReal, totalCanc, totalOut, totalAulas, taxaReal, freqGeral };
  }, [aulasMes]);

  if (!data) return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center bg-surface-card rounded-su-md border border-subtle">
      <BarChart3 size={32} className="mb-3 text-content-faint" aria-hidden="true" />
      <p className="font-display font-bold text-content-strong">Sem aulas registradas</p>
      <p className="text-su-sm text-content-muted mt-1">Nenhuma aula encontrada em {mesLabel}.</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPI
          label="Aulas realizadas"
          value={data.totalReal}
          format="number"
          sub={`de ${data.totalAulas} registradas`}
        />
        <KPI
          label="Cancelamentos"
          value={data.totalCanc}
          format="number"
          accent={data.totalCanc > 0 ? 'red' : undefined}
          sub={data.totalOut > 0 ? `+ ${plural(data.totalOut, 'feriado/recesso', 'feriados/recessos')}` : 'Nenhum feriado'}
        />
        <KPI
          label="Taxa de realização"
          value={umaCasa(data.taxaReal)}
          format="percent"
          accent={data.taxaReal >= 90 ? 'green' : data.taxaReal >= 75 ? 'yellow' : 'red'}
          sub="Meta: 90% ou mais"
        />
        <KPI
          label="Frequência média"
          value={data.freqGeral !== null ? umaCasa(data.freqGeral) : '—'}
          format={data.freqGeral !== null ? 'percent' : 'raw'}
          accent={freqAccent(data.freqGeral)}
          sub={data.freqGeral !== null ? 'Meta: 80% ou mais' : 'Nenhuma chamada lançada'}
        />
      </div>

      {/* Tabela por Professor */}
      <section className="bg-surface-card rounded-su-md border border-subtle overflow-hidden">
        <div className="px-5 py-4 border-b border-subtle flex items-center gap-2">
          <Users size={18} className="text-content-muted" aria-hidden="true" />
          <h3 className="font-display font-bold text-content-strong">Desempenho por professor</h3>
          <span className="text-su-sm text-content-muted">· {mesLabel}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-su-sm">
            <thead className={theadCls}>
              <tr>
                <th className="text-left px-5 py-2.5 font-semibold">Professor</th>
                <th className="text-center px-4 py-2.5 font-semibold">Turmas</th>
                <th className="text-center px-4 py-2.5 font-semibold">Realizadas</th>
                <th className="text-center px-4 py-2.5 font-semibold">Canceladas</th>
                <th className="text-center px-4 py-2.5 font-semibold">Freq. média</th>
                <th className="text-center px-4 py-2.5 font-semibold">Situação</th>
                <th className="px-4 py-2.5 w-24"><span className="sr-only">Detalhes</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {data.profStats.map(prof => {
                const aberto = expandedProf === prof.nome;
                const situacao = freqSituacao(prof.freqMedia);
                const idDetalhe = `turmas-${prof.nome.replace(/\W+/g, '-')}`;
                return (
                  <React.Fragment key={prof.nome}>
                    <tr className="hover:bg-surface-sunken transition-colors">
                      <td className="px-5 py-3 font-semibold text-content-strong">{prof.nome}</td>
                      <td className="px-4 py-3 text-center text-content-body tabular-nums">{prof.turmaStats.length}</td>
                      <td className="px-4 py-3 text-center font-semibold text-content-strong tabular-nums">{prof.realizadas}</td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        {prof.canceladas > 0 ? (
                          <>
                            <span className="font-semibold text-danger-fg">{prof.canceladas}</span>
                            <span className="block text-su-2xs font-medium text-content-muted">{rotuloQuemCancelou(prof)}</span>
                          </>
                        ) : <span className="text-content-faint">—</span>}
                      </td>
                      <td className={`px-4 py-3 text-center font-semibold tabular-nums ${freqTom(prof.freqMedia)}`}>
                        {prof.freqMedia !== null ? pct(prof.freqMedia) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {situacao && (
                            <span className={`text-su-2xs font-semibold px-2 py-0.5 rounded-pill ${situacao.cls}`}>{situacao.rotulo}</span>
                          )}
                          {prof.canceladasProf > 2 && (
                            <span className="text-su-2xs font-semibold px-2 py-0.5 rounded-pill bg-danger-bg text-danger-fg" title="Aulas canceladas pelo professor no mês">
                              {prof.canceladasProf} canceladas pelo prof.
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedProf(aberto ? null : prof.nome)}
                          aria-expanded={aberto}
                          aria-controls={idDetalhe}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-su-xs text-su-xs font-semibold text-accent hover:bg-blues-50 transition-colors focus:outline-none focus-visible:shadow-ring-accent"
                        >
                          Turmas
                          <ChevronDown size={14} aria-hidden="true" className={`transition-transform duration-fast ease-out ${aberto ? 'rotate-180' : ''}`} />
                        </button>
                      </td>
                    </tr>
                    {aberto && (
                      <tr id={idDetalhe}>
                        <td colSpan={7} className="px-5 py-4 bg-surface-sunken">
                          <div className="grid gap-3 md:grid-cols-2">
                            {prof.turmaStats.map(turma => (
                              <div key={turma.nome} className="bg-surface-card rounded-su-sm border border-subtle p-4">
                                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                  <span className="font-semibold text-content-strong text-su-sm">{turma.nome}</span>
                                  <div className="flex flex-wrap gap-3 text-su-xs">
                                    <span className="text-content-body font-medium">{plural(turma.realizadas, 'realizada', 'realizadas')}</span>
                                    {turma.canceladas > 0 && <span className="text-danger-fg font-medium">{plural(turma.canceladas, 'cancelada', 'canceladas')} ({rotuloQuemCancelou(turma)})</span>}
                                    {turma.freq !== null && (
                                      <span className={`font-semibold ${freqTom(turma.freq)}`}>Freq. {pct(turma.freq)}</span>
                                    )}
                                  </div>
                                </div>
                                {turma.alunos.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {[...turma.alunos]
                                      .sort((a, b) => (a.freq ?? 100) - (b.freq ?? 100))
                                      .map(aluno => {
                                        const s = freqSituacao(aluno.freq);
                                        return (
                                          <span
                                            key={aluno.nome}
                                            className={`text-su-xs px-2.5 py-1 rounded-pill font-medium ${s ? s.cls : 'bg-surface-sunken text-content-muted'}`}
                                          >
                                            {aluno.nome} · {aluno.freq !== null ? `${aluno.freq.toFixed(0)}%` : '—'}
                                          </span>
                                        );
                                      })}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Alunos em Risco */}
      {data.emRisco.length > 0 && (
        <section className="bg-surface-card rounded-su-md border border-subtle border-t-2 border-t-danger overflow-hidden">
          <div className="px-5 py-4 border-b border-subtle flex items-center gap-2">
            <AlertTriangle size={18} className="text-danger-fg" aria-hidden="true" />
            <h3 className="font-display font-bold text-content-strong">
              {plural(data.emRisco.length, 'aluno em risco', 'alunos em risco')}
            </h3>
            <span className="text-su-sm text-content-muted">· frequência abaixo de 75%</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-su-sm">
              <thead className={theadCls}>
                <tr>
                  <th className="text-left px-5 py-2.5 font-semibold">Aluno</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Turma</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Professor</th>
                  <th className="text-center px-4 py-2.5 font-semibold">Faltas / total</th>
                  <th className="text-center px-4 py-2.5 font-semibold">Frequência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {data.emRisco.map((al, i) => (
                  <tr key={i} className="hover:bg-surface-sunken">
                    <td className="px-5 py-3 font-semibold text-content-strong">{al.nome}</td>
                    <td className="px-4 py-3 text-content-body">{al.turma}</td>
                    <td className="px-4 py-3 text-content-body">{al.professor}</td>
                    <td className="px-4 py-3 text-center text-content-body tabular-nums">{al.faltas}/{al.total}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="bg-danger-bg text-danger-fg font-semibold text-su-xs px-2.5 py-1 rounded-pill tabular-nums">
                        {pct(al.freq)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
