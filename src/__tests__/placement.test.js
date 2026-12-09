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
