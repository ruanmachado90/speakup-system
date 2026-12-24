import { resumoFinanceiro, parcelasDoAno, anoDaParcela, idade, iniciais } from '../utils/fichaResumo';

const HOJE = new Date(2026, 11, 23); // 23/12/2026
const p = (id, dueDate, status = 'Pendente', extra = {}) => ({ id, dueDate, status, valuePlanned: 200, ...extra });

describe('resumoFinanceiro', () => {
  const parcelas = [
    p('a', '2026-10-10', 'Pago', { year: 2026 }),
    p('b', '2026-11-10', 'Pendente', { year: 2026, valuePaid: 50 }),
    p('c', '2026-12-10', 'Pendente', { year: 2026 }),
    p('d', '2027-01-10', 'cancelada', { year: 2027 }),
    p('e', '2027-01-10', 'Pendente', { year: 2027, anoLetivo: 2027, origem: 'renovacao' }),
    p('f', '2027-02-10', 'Pendente', { year: 2027, anoLetivo: 2027, origem: 'renovacao' }),
  ];

  it('conta pagas, abertas e vencidas (cancelada não entra)', () => {
    const r = resumoFinanceiro(parcelas, HOJE);
    expect(r).toMatchObject({ pagas: 1, emAberto: 4, vencidas: 2, valorVencido: 350, anos: [2026, 2027] });
    expect(r.proxima.id).toBe('e');
  });

  it('abre no ano da próxima parcela; sem ela, no ano atual', () => {
    expect(resumoFinanceiro(parcelas, HOJE).anoPadrao).toBe(2027);
    expect(resumoFinanceiro(parcelas.slice(0, 3), HOJE).anoPadrao).toBe(2026);
    expect(resumoFinanceiro([p('x', '2025-03-10', 'Pago', { year: 2025 })], HOJE).anoPadrao).toBe(2025);
    expect(resumoFinanceiro([], HOJE)).toMatchObject({ anoPadrao: null, proxima: null, emAberto: 0 });
  });

  it('parcelas do ano em ordem de vencimento', () => {
    expect(parcelasDoAno([parcelas[5], parcelas[4], parcelas[0]], 2027).map((x) => x.id)).toEqual(['e', 'f']);
  });
});

describe('anoDaParcela', () => {
  it('anoLetivo > year > ano do vencimento', () => {
    expect(anoDaParcela({ anoLetivo: 2027, year: 2026 })).toBe(2027);
    expect(anoDaParcela({ year: '2026' })).toBe(2026);
    expect(anoDaParcela({ dueDate: '2025-05-10' })).toBe(2025);
    expect(anoDaParcela({})).toBe(null);
  });
});

describe('idade e iniciais', () => {
  it('idade completa, conta o aniversário', () => {
    expect(idade('2012-12-23', HOJE)).toBe(14);
    expect(idade('2012-12-24', HOJE)).toBe(13);
    expect(idade('', HOJE)).toBe(null);
    expect(idade('23/12/2012', HOJE)).toBe(null);
  });
  it('iniciais do primeiro e do último nome', () => {
    expect(iniciais('Alice Ferreira da Silva')).toBe('AS');
    expect(iniciais('bento')).toBe('B');
    expect(iniciais('')).toBe('?');
  });
});
