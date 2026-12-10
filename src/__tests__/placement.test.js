import { montarResultado } from '../utils/placement';
import { whatsappDigits, nomeAluno, testeDo } from '../constants/placement';

describe('placement test Kids', () => {
  it('guarda só os campos esperados, com tipos e tamanhos limitados', () => {
    const doc = montarResultado({
      childName: '  Laura Souza ', parentName: 'Ana', phone: '(32) 99999-0000', consentimentoLGPD: true,
      theta: 0.5123, se: 0.31, bandIndex: 3, band: 'Teens 2', cefr: 'A1+ / A2', position: 'meio do livro',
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

  it('Kids 1 → turmas Kids book 1 e Kids sem book', () => {
    expect(turmasParaFaixa(turmas, PLACEMENT_TESTS.kids.bands[0].turmas).map((t) => t.id).sort()).toEqual(['d', 'e']);
  });

  it('Kids: Teens 2 → turmas Teens book 2', () => {
    expect(turmasParaFaixa(turmas, PLACEMENT_TESTS.kids.bands[3].turmas).map((t) => t.id)).toEqual(['c']);
  });
});

describe('placement Adults por etapas (v2)', () => {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const { confiancaDe, resultadoFirme, porEtapas } = require('../constants/placement');
  const raiz = path.join(__dirname, '..', '..', 'public', 'placement');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(raiz, 'tests', 'adults.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(raiz, 'engine.js'), 'utf8'), ctx);
  const T = ctx.window.PT_TEST;
  const PTEngine = ctx.window.PTEngine;

  // aluno simulado: acerta tudo até o nível `ate` e erra o resto
  function rodar(ate, inicio = 'A2') {
    let s = 1;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const E = PTEngine.create(T, rnd);
    const S = E.fresh(inicio);
    for (let g = 0; g < 60; g += 1) {
      const u = E.next(S);
      if (!u) break;
      const its = u.type === 'item' ? [u.item] : u.items;
      if (u.type === 'set') E.markSet(S, u.set);
      its.forEach((it) => E.answer(S, it, T.levels.indexOf(it.level) <= T.levels.indexOf(ate) ? it.a : -1));
      if (E.advance(S) === 'end') break;
    }
    return { S, r: E.classify(S) };
  }

  it('banco: ids únicos, gabarito válido e níveis conhecidos', () => {
    const todos = T.items.concat(...T.sets.map((x) => x.items));
    const ids = todos.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    todos.forEach((it) => {
      expect(T.levels).toContain(it.level);
      expect(Number.isInteger(it.a) && it.a >= 0 && it.a < it.opts.length).toBe(true);
    });
    T.items.forEach((it) => expect(['G', 'V']).toContain(it.skill));
    expect(T.bands).toHaveLength(T.levels.length);
  });

  it('iniciante para na Etapa 1, sem ver B2/C1', () => {
    const { S, r } = rodar('A1', 'A1');
    expect(r.stage).toBe(0);
    expect(['A1', 'A2']).toContain(r.level);
    expect(S.resp.length).toBeLessThanOrEqual(15);
    expect(S.resp.some((x) => ['B2', 'C1'].includes(x.lv))).toBe(false);
    expect(r.ceiling).toBe(false);
  });

  it('B1 termina em B1/B1+ sem teto', () => {
    const { r } = rodar('B1+', 'A2+');
    expect(['B1', 'B1+']).toContain(r.level);
    expect(r.ceiling).toBe(false);
  });

  it('quem acerta tudo chega à Etapa 3, ganha C1 com teto e nunca passa de 30 questões', () => {
    const { S, r } = rodar('C1', 'A1');
    expect(r.stage).toBe(2);
    expect(r.level).toBe('C1');
    expect(r.ceiling).toBe(true);
    expect(S.resp.length).toBeLessThanOrEqual(T.maxItems);
    expect(new Set(S.resp.map((x) => x.id)).size).toBe(S.resp.length);
  });

  it('mesma autoavaliação com desempenho diferente dá níveis diferentes', () => {
    const niveis = ['A1', 'B1', 'C1'].map((n) => rodar(n, 'A2+').r.level);
    expect(new Set(niveis).size).toBe(3);
  });

  it('a confiança é calculada (nunca 100%) e vem com motivos', () => {
    ['A1', 'A2+', 'B1+', 'C1'].forEach((n) => {
      const { r } = rodar(n);
      expect(r.confidence.value).toBeGreaterThan(0);
      expect(r.confidence.value).toBeLessThan(100);
      expect(r.confidence.factors.length).toBeGreaterThan(0);
    });
  });

  it('montarResultado guarda os campos das etapas só no v2', () => {
    const v2 = montarResultado({
      version: 2, studentName: 'Ana Lima', phone: '(32) 99999-0000', consentimentoLGPD: true, selfLevel: 'Me viro bem',
      startLevel: 'A2+', stage: 3, stageAcc: [0.9, 0.8, 0.95], ceiling: true, confidence: 71.4, confNear: 99,
      confFactors: ['30 questões'], levelStats: { B2: { n: 6, ok: 6 }, X9: { n: 1, ok: 1 } }, rule60: 'C1', elapsedMs: 1500000,
      bandIndex: 6, band: 'C1 Advanced', cefr: 'C1', probs: [0, 0, 0, 0, 0, 0.3, 0.7],
      responses: [{ id: 'SU-G01', s: 'G', lv: 'C1', st: 3, ok: true, ans: 0 }],
    }, 'adults');
    expect(v2.stage).toBe(3);
    expect(v2.ceiling).toBe(true);
    expect(v2.confidence).toBe(71);
    expect(v2.levelStats).toEqual({ B2: { n: 6, ok: 6 } });
    expect(v2.responses[0].lv).toBe('C1');
    expect(porEtapas(v2)).toBe(true);
    expect(confiancaDe(v2)).toBe(71);
    expect(resultadoFirme(v2)).toBe(false);          // teto: sempre conversar
    const v1 = montarResultado({ version: 1, bandIndex: 2, probs: [0, 0.1, 0.8] }, 'adults');
    expect(v1).not.toHaveProperty('stage');
    expect(confiancaDe(v1)).toBe(80);
    expect(testeDo({ test: 'adults' }).bands[4].notaV1).toBeTruthy();
  });
});
