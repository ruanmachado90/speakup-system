import { montarResultado } from '../utils/placement';
import { whatsappDigits, nomeAluno, testeDo } from '../constants/placement';

describe('placement test Kids', () => {
  it('guarda só os campos esperados, com tipos e tamanhos limitados', () => {
    const doc = montarResultado({
      childName: '  Laura Souza ', parentName: 'Ana', phone: '(32) 99999-0000', consentimentoLGPD: true,
      theta: 0.5123, se: 0.31, bandIndex: 3, band: 'Wider World 1', cefr: 'A1+ / A2', position: 'meio do livro',
      probs: [0, 0.01, 0.2, 0.7, 0.09], skills: { L: { n: 5, ok: 4 }, G: { n: 15, ok: 10 } },
      nItems: 40, nCorrect: 28, durationMs: 900000.7,
      responses: [{ id: 'L01', s: 'L', b: -2.3, ok: true, ans: 1, plays: 2, ms: 3000, q: 'x'.repeat(200), extra: 'nao' }],
      hacker: 'campo estranho',
    }, 'kids');
    expect(doc.test).toBe('kids');
    expect(doc.childName).toBe('Laura Souza');
    expect(doc.status).toBe('novo');
    expect(doc.source).toBe('placement-kids');
    expect(doc).not.toHaveProperty('hacker');
    expect(doc).not.toHaveProperty('studentName');
    expect(doc.skills.V).toEqual({ n: 0, ok: 0 });
    expect(doc.durationMs).toBe(900000);
    expect(doc.responses[0]).not.toHaveProperty('extra');
    expect(doc.responses[0].q).toHaveLength(90);
  });

  it('consentimento só vale se vier true', () => {
    expect(montarResultado({ consentimentoLGPD: 'sim' }).consentimentoLGPD).toBe(false);
  });

  it('monta o número do WhatsApp com 55', () => {
    expect(whatsappDigits('(32) 99999-0000')).toBe('5532999990000');
    expect(whatsappDigits('5532999990000')).toBe('5532999990000');
  });
});

describe('placement test Adults', () => {
  const payload = {
    test: 'kids', studentName: ' João Lima ', phone: '(32) 98888-7777', consentimentoLGPD: true, selfLevel: 'Sei o básico',
    theta: 0.2, se: 0.4, bandIndex: 2, band: 'General English Book 3', cefr: 'A2+', position: 'início do livro',
    probs: [0, 0.1, 0.6, 0.3, 0], skills: { G: { n: 12, ok: 8 } }, nItems: 34, nCorrect: 20, durationMs: 1200000,
    responses: [], childName: 'não deve entrar',
  };

  it('o teste vem da URL, não do que o iframe manda', () => {
    const doc = montarResultado(payload, 'adults');
    expect(doc.test).toBe('adults');
    expect(doc.source).toBe('placement-adults');
    expect(doc.studentName).toBe('João Lima');
    expect(doc.parentName).toBe('');
    expect(doc.selfLevel).toBe('Sei o básico');
    expect(doc).not.toHaveProperty('childName');
  });

  it('teste desconhecido cai no Kids', () => {
    expect(montarResultado(payload, 'xyz').test).toBe('kids');
  });

  it('nome do aluno e faixas por teste', () => {
    expect(nomeAluno({ studentName: 'João' })).toBe('João');
    expect(nomeAluno({ childName: 'Laura' })).toBe('Laura');
    expect(testeDo({ test: 'adults' }).bands[3].cefr).toBe('B1');
    expect(testeDo({}).nome).toBe('Kids');
  });
});

describe('turmas sugeridas pelo placement', () => {
  const { turmasParaFaixa, grupoDaTurma } = require('../utils/placementTurmas');
  const { PLACEMENT_TESTS } = require('../constants/placement');
  const turmas = [
    { id: 'a', nome: 'GENERAL ENGLISH 2 - Seg/Qua 19:00 - Ana', curso: 'GENERAL ENGLISH', book: 2, nivel: 'A2', maxAlunos: 8, alunosIds: ['1', '2'] },
    { id: 'b', nome: 'SpeakOut A2 - Seg 15:30', nivel: 'A2', maxAlunos: 6, alunosIds: ['1', '2', '3', '4', '5', '6'] },
    { id: 'c', nome: 'TEENS 2 - Ter/Qui', curso: 'TEENS', book: 2, nivel: 'A2' },
    { id: 'd', nome: 'KIDS 1 - Sáb', curso: 'KIDS', book: 1, nivel: 'A1' },
    { id: 'e', nome: 'Kids antiga', nivel: 'A1' },
    { id: 'f', nome: 'B2 First - Ter 10:00', nivel: 'B2' },
  ];

  it('separa o grupo do curso pelo curso ou pelo nome', () => {
    expect(grupoDaTurma(turmas[0])).toBe('adulto');
    expect(grupoDaTurma(turmas[2])).toBe('teens');
    expect(grupoDaTurma(turmas[4])).toBe('kids');
  });

  it('Adults A2 → turmas adultas de nível A2, com mais vagas primeiro', () => {
    const r = turmasParaFaixa(turmas, PLACEMENT_TESTS.adults.bands[1].turmas);
    expect(r.map((t) => t.id)).toEqual(['a', 'b']);
    expect(r[0].vagas).toBe(6);
    expect(r[1].vagas).toBe(0);
  });

  it('Adults acima do Book 4 → B1+ ou B2', () => {
    expect(turmasParaFaixa(turmas, PLACEMENT_TESTS.adults.bands[4].turmas).map((t) => t.id)).toEqual(['f']);
  });

  it('Kids Fly High 1 → Kids book 1 e Kids sem book', () => {
    expect(turmasParaFaixa(turmas, PLACEMENT_TESTS.kids.bands[0].turmas).map((t) => t.id).sort()).toEqual(['d', 'e']);
  });

  it('Kids Wider World 1 → Teens book 2', () => {
    expect(turmasParaFaixa(turmas, PLACEMENT_TESTS.kids.bands[3].turmas).map((t) => t.id)).toEqual(['c']);
  });
});
