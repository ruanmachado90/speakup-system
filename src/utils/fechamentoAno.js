// Fechamento do ano letivo (etapa 6 do docs/rematricula/PLANO.md, seção 4.5).
//
// Antes das turmas mudarem para o ano seguinte, guarda uma foto do ano:
//  - por turma: turmas-historico/{turmaId}_{ano} (nome, curso, book, nível,
//    professor, horários, alunos, aulas dadas, frequência média);
//  - por aluno: historicoAnual.{ano} (turmas, curso, mensalidade, frequência,
//    notas por semestre, situação, financeiro, certificados, renovação).
// Os dados de origem (aulas, notas, parcelas, certificados) continuam onde
// estão; a foto é para consulta rápida e para não perder book/professor.
//
// historicoAnual é um MAPA por ano (não lista, como dizia o plano): gravar de
// novo substitui só aquele ano, e nada se duplica.
//
// Funções puras; a leitura e a gravação ficam em components/renovacao/FechamentoAno.jsx.
import { isAulaRealizada } from './aulas';
import { CATEGORIAS, calcularConceito, calcularMediaCategoria } from '../hooks/useNotas';
import { situacaoParcela } from './fichaAluno';
import { anoDaParcela } from './fichaResumo';
import { saldoDevedor } from './mensalidade';

const doAno = (iso, ano) => String(iso || '').slice(0, 4) === String(ano);
const arred1 = (n) => Math.round(n * 10) / 10;
const centavos = (v) => Math.round(Number(v || 0) * 100);

/** Status da chamada → presente | falta | justificada (o diário grava 'falta-justificada'). */
const statusChamada = (s) => (s === 'falta-justificada' ? 'justificada' : s);

/** Aulas realizadas no ano (data "AAAA-MM-DD"). */
export const aulasDoAno = (aulas = [], ano) => aulas.filter((a) => doAno(a.data, ano) && isAulaRealizada(a));

/**
 * Frequência do aluno nas aulas do ano em que ele aparece na chamada
 * (qualquer turma). Justificada não conta como presença.
 * → { aulasDadas, presencas, faltas, justificadas, percentual } | null
 */
export function frequenciaNoAno(aulas = [], studentId) {
  const registros = aulas
    .map((a) => (a.chamadas || []).find((c) => c.alunoId === studentId))
    .filter(Boolean)
    .map((c) => statusChamada(c.status));
  if (!registros.length) return null;
  const presencas = registros.filter((s) => s === 'presente').length;
  const justificadas = registros.filter((s) => s === 'justificada').length;
  return {
    aulasDadas: registros.length,
    presencas,
    faltas: registros.length - presencas - justificadas,
    justificadas,
    percentual: Math.round((presencas / registros.length) * 100),
  };
}

/**
 * Notas do aluno por semestre ("2026-1", "2026-2"): total 0–100 só com as
 * três partes lançadas (igual à tela de Notas). Mais de uma turma no mesmo
 * semestre → fica a de maior total.
 */
export function notasDoAno({ grades = [], avaliacoes = [] }, studentId, ano) {
  const avsPorTurmaSem = new Map();
  avaliacoes.forEach((av) => {
    const k = `${av.turmaId}|${av.semestre}`;
    avsPorTurmaSem.set(k, [...(avsPorTurmaSem.get(k) || []), av]);
  });
  const notas = {};
  grades
    .filter((g) => g.studentId === studentId && String(g.semestre || '').startsWith(`${ano}-`))
    .forEach((g) => {
      const avs = avsPorTurmaSem.get(`${g.turmaId}|${g.semestre}`) || [];
      const medias = CATEGORIAS.map((c) => calcularMediaCategoria(avs.filter((a) => a.tipo === c.tipo), g.scores || {}, c.max));
      if (!medias.every((m) => m != null)) return;
      const media = arred1(medias.reduce((s, m) => s + m, 0));
      if (!notas[g.semestre] || notas[g.semestre].media < media) notas[g.semestre] = { media, conceito: calcularConceito(media) };
    });
  return notas;
}

/** Parcelas do ano (sem as canceladas). */
export function financeiroDoAno(payments = [], studentId, ano, hojeYMD) {
  const doAluno = payments.filter((p) => p.studentId === studentId && anoDaParcela(p) === ano && p.status !== 'cancelada');
  const abertas = doAluno.filter((p) => ['Pendente', 'Vencido'].includes(situacaoParcela(p, hojeYMD)));
  return {
    parcelas: doAluno.length,
    pagas: doAluno.filter((p) => p.status === 'Pago').length,
    emAberto: abertas.length,
    valorEmAbertoCentavos: abertas.reduce((s, p) => s + centavos(saldoDevedor(p)), 0),
  };
}

/** Situação do aluno no ano: concluiu (ativo no fim do ano) ou cancelou (cancelado no ano). */
export function situacaoNoAno(aluno) {
  if (aluno.status === 'cancelado') return 'cancelou';
  return 'concluiu';
}

/**
 * Quem entra no fechamento: ativo hoje, ou cancelado durante o ano, ou com
 * parcela/aula no ano (cancelado sem data, mas que estudou).
 */
export function alunosDoAno(students = [], { payments = [], aulas = [] }, ano) {
  const comParcela = new Set(payments.filter((p) => anoDaParcela(p) === ano && p.status !== 'cancelada').map((p) => p.studentId));
  const comAula = new Set(aulas.flatMap((a) => (a.chamadas || []).map((c) => c.alunoId)));
  return students.filter((s) => s.status === 'ativo'
    || (s.status === 'cancelado' && doAno(s.cancelDate, ano))
    || comParcela.has(s.id)
    || comAula.has(s.id));
}

// Convite do aluno que vale para o histórico: o mais avançado (efetivada vence
// um cancelado antigo; expirado só se não houver outro).
const PRIORIDADE_CONVITE = ['efetivada', 'aguardando_regularizacao', 'respondida', 'nao_renovara', 'aberta', 'enviada', 'gerada', 'expirada', 'cancelada'];

/** Situação da renovação do ano seguinte: pelos convites; sem convite, pelo resumo no aluno. */
export function statusRenovacao(aluno, convites = [], anoSeguinte) {
  const doAluno = convites.filter((c) => c.studentId === aluno.id && Number(c.anoLetivo) === anoSeguinte);
  const melhor = doAluno.map((c) => c.status).sort((a, b) => {
    const pa = PRIORIDADE_CONVITE.indexOf(a); const pb = PRIORIDADE_CONVITE.indexOf(b);
    return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
  })[0];
  return melhor || aluno.renovacoes?.[String(anoSeguinte)]?.status || 'sem_convite';
}

const resumoTurma = (t, professores = []) => ({
  turmaId: t.id,
  nome: t.nome || t.name || '',
  curso: t.curso || '',
  book: t.book ?? '',
  nivel: t.nivel || '',
  professor: professores.find((p) => p.id === t.professorId)?.nome || t.professor || '',
});

/** Foto da turma para turmas-historico/{turmaId}_{ano}. */
export function fotoDaTurma(turma, { aulas = [], students = [], professores = [], ano }) {
  const daTurma = aulas.filter((a) => a.turmaId === turma.id);
  const comChamada = daTurma.filter((a) => (a.chamadas || []).length);
  const freq = comChamada.length
    ? Math.round((comChamada.reduce((s, a) => s + a.chamadas.filter((c) => c.status === 'presente').length / a.chamadas.length, 0) / comChamada.length) * 100)
    : null;
  const porId = new Map(students.map((s) => [s.id, s]));
  return {
    ...resumoTurma(turma, professores),
    ano,
    professorId: turma.professorId || null,
    dias: turma.dias ?? null,
    horario: turma.horario ?? null,
    horarios: turma.horarios ?? null,
    alunos: (turma.alunosIds || []).map((id) => ({ id, nome: porId.get(id)?.name || 'Aluno removido' })),
    aulasDadas: daTurma.length,
    frequenciaMedia: freq,
  };
}

/** Entrada historicoAnual.{ano} do aluno. */
export function historicoDoAluno(aluno, { turmas = [], aulas = [], grades = [], avaliacoes = [], certificados = [], payments = [], professores = [], convites = [], ano, hojeYMD }) {
  return {
    ano,
    turmas: turmas.filter((t) => (t.alunosIds || []).includes(aluno.id)).map((t) => resumoTurma(t, professores)),
    curso: aluno.course || '',
    mensalidadeCentavos: centavos(aluno.fee),
    frequencia: frequenciaNoAno(aulas, aluno.id),
    notas: notasDoAno({ grades, avaliacoes }, aluno.id, ano),
    situacao: situacaoNoAno(aluno),
    financeiro: financeiroDoAno(payments, aluno.id, ano, hojeYMD),
    certificados: certificados
      .filter((c) => c.studentId === aluno.id && c.status !== 'revogado' && doAno(c.dataEmissao || new Date(c.criadoEm || 0).toISOString(), ano))
      .map((c) => c.codigo),
    renovacao: statusRenovacao(aluno, convites, ano + 1),
  };
}

/**
 * Tudo que o fechamento vai gravar + números para a prévia.
 * → { turmas: [{id, foto}], alunos: [{id, nome, historico}], resumo }
 */
export function montarFechamento({ students = [], turmas = [], aulas = [], grades = [], avaliacoes = [], certificados = [], payments = [], professores = [], convites = [], ano, hojeYMD }) {
  const aulasAno = aulasDoAno(aulas, ano);
  const ctx = { turmas, aulas: aulasAno, grades, avaliacoes, certificados, payments, professores, convites, ano, hojeYMD, students };
  const alunos = alunosDoAno(students, { payments, aulas: aulasAno }, ano)
    .map((s) => ({ id: s.id, nome: s.name || '', historico: historicoDoAluno(s, ctx) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const fotos = turmas.map((t) => ({ id: `${t.id}_${ano}`, foto: fotoDaTurma(t, ctx) }));
  const contar = (f) => alunos.filter((a) => f(a.historico)).length;
  return {
    turmas: fotos,
    alunos,
    resumo: {
      turmas: fotos.length,
      turmasSemAula: fotos.filter((t) => !t.foto.aulasDadas).length,
      alunos: alunos.length,
      concluiram: contar((h) => h.situacao === 'concluiu'),
      cancelaram: contar((h) => h.situacao === 'cancelou'),
      semTurma: contar((h) => !h.turmas.length),
      comFrequencia: contar((h) => h.frequencia),
      comNota: contar((h) => Object.keys(h.notas).length),
      comCertificado: contar((h) => h.certificados.length),
      comParcelaEmAberto: contar((h) => h.financeiro.emAberto),
      aulas: aulasAno.length,
    },
  };
}
