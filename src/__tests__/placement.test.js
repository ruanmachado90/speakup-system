import { montarResultado } from '../utils/placement';
import { whatsappDigits } from '../constants/placement';

describe('placement test Kids', () => {
  it('guarda só os campos esperados, com tipos e tamanhos limitados', () => {
    const doc = montarResultado({
      childName: '  Laura Souza ', parentName: 'Ana', phone: '(32) 99999-0000', consentimentoLGPD: true,
      theta: 0.5123, se: 0.31, bandIndex: 3, band: 'Wider World 1', cefr: 'A1+ / A2', position: 'meio do livro',
      probs: [0, 0.01, 0.2, 0.7, 0.09], skills: { L: { n: 5, ok: 4 }, G: { n: 15, ok: 10 } },
      nItems: 40, nCorrect: 28, durationMs: 900000.7,
      responses: [{ id: 'L01', s: 'L', b: -2.3, ok: true, ans: 1, plays: 2, ms: 3000, q: 'x'.repeat(200), extra: 'nao' }],
      hacker: 'campo estranho',
    });
    expect(doc.childName).toBe('Laura Souza');
    expect(doc.status).toBe('novo');
    expect(doc.source).toBe('placement-kids');
    expect(doc).not.toHaveProperty('hacker');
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
