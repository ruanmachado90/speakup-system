jest.mock('../firebase', () => ({ db: {}, auth: {} }));

import {
  aulasDoAno, frequenciaNoAno, statusRenovacao, notasDoAno, financeiroDoAno, alunosDoAno, fotoDaTurma, historicoDoAluno, montarFechamento,
} from '../utils/fechamentoAno';

const ANO = 2026;
const HOJE = '2026-12-27';

const aula = (data, turmaId, chamadas, status) => ({ data, turmaId, chamadas, ...(status ? { status } : {}) });
const ch = (alunoId, status) => ({ alunoId, status });

const aulas = [
  aula('2026-03-02', 't1', [ch('a1', 'presente'), ch('a2', 'falta')]),
  aula('2026-03-04', 't1', [ch('a1', 'falta-justificada'), ch('a2', 'presente')]),
  aula('2026-03-09', 't1', [ch('a1', 'presente'), ch('a2', 'presente')]),
  aula('2026-04-21', 't1', [], 'feriado'),
  aula('2025-11-10', 't1', [ch('a1', 'falta')]),
];

describe('aulas e frequência', () => {
  it('só aulas realizadas do ano', () => {
    expect(aulasDoAno(aulas, ANO)).toHaveLength(3);
  });
  it('conta presença, falta e justificada (justificada não é presença)', () => {
    expect(frequenciaNoAno(aulasDoAno(aulas, ANO), 'a1')).toEqual({ aulasDadas: 3, presencas: 2, faltas: 0, justificadas: 1, percentual: 67 });
    expect(frequenciaNoAno(aulasDoAno(aulas, ANO), 'zz')).toBe(null);
  });
});

describe('notasDoAno', () => {
  const avaliacoes = [
    { id: 'w1', turmaId: 't1', semestre: '2026-1', tipo: 'written', pontos: 10 },
    { id: 'l1', turmaId: 't1', semestre: '2026-1', tipo: 'listening', pontos: 10 },
    { id: 's1', turmaId: 't1', semestre: '2026-1', tipo: 'speaking', pontos: 10 },
    { id: 'w2', turmaId: 't1', semestre: '2026-2', tipo: 'written', pontos: 10 },
  ];
  it('total só com as 3 partes; semestre incompleto fica de fora', () => {
    const grades = [
      { studentId: 'a1', turmaId: 't1', semestre: '2026-1', scores: { w1: 8, l1: 10, s1: 5 } },
      { studentId: 'a1', turmaId: 't1', semestre: '2026-2', scores: { w2: 9 } },
      { studentId: 'a1', turmaId: 't1', semestre: '2025-2', scores: { w1: 10 } },
    ];
    // 0,8×50 + 1×30 + 0,5×20 = 80
    expect(notasDoAno({ grades, avaliacoes }, 'a1', ANO)).toEqual({ '2026-1': { media: 80, conceito: 'B' } });
  });
});

describe('financeiroDoAno', () => {
  it('parcelas do ano sem as canceladas; aberto pelo saldo', () => {
    const payments = [
      { studentId: 'a1', year: 2026, dueDate: '2026-11-10', status: 'Pago', valuePlanned: 200 },
      { studentId: 'a1', year: 2026, dueDate: '2026-12-10', status: 'Pendente', valuePlanned: 200, valuePaid: 50 },
      { studentId: 'a1', year: 2026, dueDate: '2026-12-20', status: 'cancelada', valuePlanned: 200 },
      { studentId: 'a1', year: 2027, anoLetivo: 2027, dueDate: '2027-01-10', status: 'Pendente', valuePlanned: 210 },
    ];
    expect(financeiroDoAno(payments, 'a1', ANO, HOJE)).toEqual({ parcelas: 2, pagas: 1, emAberto: 1, valorEmAbertoCentavos: 15000 });
  });
});

describe('alunosDoAno', () => {
  it('ativos, cancelados no ano e quem estudou no ano', () => {
    const students = [
      { id: 'ativo', status: 'ativo' },
      { id: 'canc26', status: 'cancelado', cancelDate: '2026-05-02' },
      { id: 'canc25', status: 'cancelado', cancelDate: '2025-10-01' },
      { id: 'semData', status: 'cancelado' },
      { id: 'comAula', status: 'cancelado' },
    ];
    const r = alunosDoAno(students, { payments: [], aulas: [aula('2026-02-02', 't1', [ch('comAula', 'presente')])] }, ANO);
    expect(r.map((s) => s.id)).toEqual(['ativo', 'canc26', 'comAula']);
  });
});

describe('foto da turma e histórico do aluno', () => {
  const turma = { id: 't1', nome: 'Kids 2', curso: 'KIDS', book: 2, nivel: 'A1', professorId: 'p1', professor: 'Ana', dias: ['Segunda'], horario: '14:00', alunosIds: ['a1', 'a2', 'sumiu'] };
  const students = [{ id: 'a1', name: 'Alice', status: 'ativo', fee: 189.9, course: 'KIDS' }, { id: 'a2', name: 'Bento', status: 'ativo' }];
  const professores = [{ id: 'p1', nome: 'Ana Paula' }];

  it('foto guarda turma, professor do cadastro, alunos e frequência média', () => {
    const f = fotoDaTurma(turma, { aulas: aulasDoAno(aulas, ANO), students, professores, ano: ANO });
    expect(f).toMatchObject({
      turmaId: 't1', nome: 'Kids 2', book: 2, nivel: 'A1', professor: 'Ana Paula', ano: ANO, aulasDadas: 3,
      alunos: [{ id: 'a1', nome: 'Alice' }, { id: 'a2', nome: 'Bento' }, { id: 'sumiu', nome: 'Aluno removido' }],
    });
    // (1/2 + 1/2 + 2/2) / 3 = 67%
    expect(f.frequenciaMedia).toBe(67);
  });

  it('histórico do aluno', () => {
    const h = historicoDoAluno({ ...students[0], renovacoes: { 2027: { status: 'efetivada' } } }, {
      turmas: [turma], aulas: aulasDoAno(aulas, ANO), professores, ano: ANO, hojeYMD: HOJE,
      certificados: [
        { codigo: 'SU-2026-AAA', studentId: 'a1', dataEmissao: '2026-12-15', status: 'valido' },
        { codigo: 'SU-2026-BBB', studentId: 'a1', dataEmissao: '2026-06-15', status: 'revogado' },
        { codigo: 'SU-2025-CCC', studentId: 'a1', dataEmissao: '2025-12-15', status: 'valido' },
      ],
    });
    expect(h).toMatchObject({
      ano: ANO, curso: 'KIDS', mensalidadeCentavos: 18990, situacao: 'concluiu', renovacao: 'efetivada',
      turmas: [{ turmaId: 't1', nome: 'Kids 2', professor: 'Ana Paula' }],
      frequencia: { aulasDadas: 3, percentual: 67 },
      certificados: ['SU-2026-AAA'],
    });
  });

  it('montarFechamento: ids das fotos e resumo', () => {
    const r = montarFechamento({ students, turmas: [turma], aulas, professores, ano: ANO, hojeYMD: HOJE });
    expect(r.turmas.map((t) => t.id)).toEqual(['t1_2026']);
    expect(r.alunos.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(r.resumo).toMatchObject({ turmas: 1, alunos: 2, concluiram: 2, cancelaram: 0, semTurma: 0, comFrequencia: 2, aulas: 3 });
    expect(r.alunos[1].historico.renovacao).toBe('sem_convite');
  });
});

describe('statusRenovacao', () => {
  it('pelos convites, o mais avançado; sem convite, pelo resumo do aluno', () => {
    const convites = [
      { studentId: 'a1', anoLetivo: 2027, status: 'cancelada' },
      { studentId: 'a1', anoLetivo: 2027, status: 'efetivada' },
      { studentId: 'a2', anoLetivo: 2027, status: 'enviada' },
      { studentId: 'a3', anoLetivo: 2026, status: 'efetivada' },
    ];
    expect(statusRenovacao({ id: 'a1' }, convites, 2027)).toBe('efetivada');
    expect(statusRenovacao({ id: 'a2' }, convites, 2027)).toBe('enviada');
    expect(statusRenovacao({ id: 'a3' }, convites, 2027)).toBe('sem_convite');
    expect(statusRenovacao({ id: 'a4', renovacoes: { 2027: { status: 'nao_renovara' } } }, [], 2027)).toBe('nao_renovara');
  });
});
