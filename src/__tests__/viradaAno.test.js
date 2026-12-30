jest.mock('../firebase', () => ({ db: {}, auth: {} }));

import { planejarVirada, patchDaVirada, contratoNovo, podeAplicarVirada, viradaJaAplicada } from '../utils/viradaAno';
import { aulasDoAno, anosComAula } from '../utils/aulas';
import { mrr } from '../utils/reportKPIs';
import { feeNoAno } from '../utils/feeNoAno';
import { diaDoVencimento, alunoNoContratoOriginal } from '../utils/contrato';

const convite = (over = {}) => ({
  codigo: 'R1', studentId: 'a1', anoLetivo: 2027, status: 'efetivada',
  efetivacao: { paymentIds: ['R1_01', 'R1_02'], valores: { valorPagamento: 30800, pagamentos: 12 } },
  ...over,
});
const parcelasR1 = [
  { id: 'R1_02', studentId: 'a1', dueDate: '2027-02-10', valuePlanned: 308, origem: 'renovacao', renovacaoId: 'R1', status: 'pendente' },
  { id: 'R1_01', studentId: 'a1', dueDate: '2027-01-10', valuePlanned: 308, origem: 'renovacao', renovacaoId: 'R1', status: 'pendente' },
  { id: 'old', studentId: 'a1', dueDate: '2027-01-05', valuePlanned: 290, status: 'cancelada' },
];
const alice = { id: 'a1', name: 'Alice', status: 'ativo', fee: 290, installments: 12, dueDate: '2026-01-05' };

describe('contratoNovo', () => {
  test('valor da efetivação, 12 pagamentos e o 1º vencimento das parcelas da renovação', () => {
    expect(contratoNovo(convite(), parcelasR1)).toEqual({ fee: 308, installments: 12, dueDate: '2027-01-10', parcelas: 2 });
  });
  test('sem valores gravados, usa a 1ª parcela', () => {
    expect(contratoNovo(convite({ efetivacao: { paymentIds: ['R1_01', 'R1_02'] } }), parcelasR1).fee).toBe(308);
  });
});

describe('planejarVirada', () => {
  const base = { ano: 2027, convites: [convite()], payments: parcelasR1 };

  test('renovado entra com antes e depois', () => {
    const p = planejarVirada({ ...base, students: [alice] });
    expect(p.aplicar).toHaveLength(1);
    expect(p.aplicar[0]).toMatchObject({
      studentId: 'a1', mudaValor: true,
      antes: { fee: 290, installments: 12, dueDate: '2026-01-05' },
      depois: { fee: 308, installments: 12, dueDate: '2027-01-10' },
    });
    expect(p.naoRenovaram).toEqual([]);
  });

  test('já aplicado não entra de novo', () => {
    const p = planejarVirada({ ...base, students: [{ ...alice, renovacoes: { 2027: { status: 'efetivada', viradaEm: 1 } } }] });
    expect(p.aplicar).toEqual([]);
    expect(p.jaAplicados).toHaveLength(1);
  });

  test('cancelado depois de efetivar fica travado', () => {
    const p = planejarVirada({ ...base, students: [{ ...alice, status: 'cancelado' }] });
    expect(p.aplicar).toEqual([]);
    expect(p.travados[0].motivo).toMatch(/cancelada/);
  });

  test('sem parcelas da renovação fica travado', () => {
    const p = planejarVirada({ ...base, payments: [], students: [alice] });
    expect(p.travados).toHaveLength(1);
  });

  test('não renovados: situação e parcelas do contrato antigo no ano novo', () => {
    const bruno = { id: 'b1', name: 'Bruno', status: 'ativo', fee: 250 };
    const carla = { id: 'c1', name: 'Carla', status: 'ativo', fee: 250 };
    const p = planejarVirada({
      ano: 2027,
      convites: [convite(), { codigo: 'R2', studentId: 'b1', anoLetivo: 2027, status: 'nao_renovara' }],
      students: [alice, carla, bruno, { id: 'x', name: 'Xavier', status: 'cancelado' }],
      payments: [...parcelasR1,
        { id: 'p1', studentId: 'c1', dueDate: '2027-03-05', status: 'pendente' },
        { id: 'p2', studentId: 'c1', dueDate: '2027-01-05', status: 'Pago' },
        { id: 'p3', studentId: 'c1', dueDate: '2026-12-05', status: 'pendente' }],
    });
    expect(p.naoRenovaram).toEqual([
      { studentId: 'b1', nome: 'Bruno', curso: '', situacao: 'nao_renovara', abertasNoAno: 0, pagasNoAno: 0 },
      { studentId: 'c1', nome: 'Carla', curso: '', situacao: 'sem_convite', abertasNoAno: 1, pagasNoAno: 1 },
    ]);
    expect(p.resumo).toMatchObject({ renovados: 1, aplicar: 1, naoRenovaram: 2, semParcelasNoAno: 1 });
  });
});

describe('patchDaVirada', () => {
  const item = planejarVirada({ ano: 2027, convites: [convite()], payments: parcelasR1, students: [alice] }).aplicar[0];

  test('grava contrato novo, marca a virada e guarda o anterior', () => {
    const { campos, historico } = patchDaVirada(item, { ano: 2027, por: 'sec@x', agora: 5 });
    expect(campos).toEqual({
      fee: 308, installments: 12, dueDate: '2027-01-10',
      'renovacoes.2027.viradaEm': 5, 'renovacoes.2027.viradaPor': 'sec@x',
      'renovacoes.2027.contratoAnterior': { fee: 290, installments: 12, dueDate: '2026-01-05' },
    });
    expect(historico).toMatchObject({ fee: 308, feeAnterior: 290, modo: 'plano', vigenteDesde: '2027-01-10', por: 'sec@x' });
  });

  test('mesmo valor: sem entrada no histórico de mensalidade', () => {
    expect(patchDaVirada({ ...item, mudaValor: false }, { ano: 2027 }).historico).toBeNull();
  });
});

describe('datas', () => {
  test('só grava a partir de 1º de janeiro', () => {
    expect(podeAplicarVirada(2027, new Date(2026, 11, 31, 23, 59))).toBe(false);
    expect(podeAplicarVirada(2027, new Date(2027, 0, 1, 0, 1))).toBe(true);
  });
  test('viradaJaAplicada', () => {
    expect(viradaJaAplicada({ renovacoes: { 2027: { viradaEm: 1 } } }, 2027)).toBe(true);
    expect(viradaJaAplicada({}, 2027)).toBe(false);
  });
});

describe('frequência por ano', () => {
  const aulas = [{ data: '2026-11-10' }, { data: '2027-02-03' }, { data: '2027-02-05' }, { data: null }];
  test('aulasDoAno filtra pela data da aula', () => {
    expect(aulasDoAno(aulas, 2027)).toHaveLength(2);
    expect(aulasDoAno(aulas, 2026)).toHaveLength(1);
  });
  test('anosComAula, do mais recente', () => {
    expect(anosComAula(aulas)).toEqual([2027, 2026]);
  });
});

describe('depois da virada', () => {
  const virado = {
    id: 'a1', status: 'ativo', fee: 308, installments: 12, dueDate: '2027-01-10', createdAt: '2025-02-01',
    renovacoes: { 2027: { viradaEm: 5, contratoAnterior: { fee: 290, installments: 12, dueDate: '2026-01-05' } } },
  };

  test('relatório de um mês anterior à virada usa a mensalidade antiga', () => {
    expect(feeNoAno(virado, 2026)).toBe(290);
    expect(feeNoAno(virado, 2027)).toBe(308);
    expect(feeNoAno({ fee: 200 }, 2026)).toBe(200);
    expect(mrr([virado], 11, 2026).valor).toBe(290);
  });

  test('contrato já assinado mostra os valores daquele contrato', () => {
    expect(alunoNoContratoOriginal(virado)).toMatchObject({ fee: 290, dueDate: '2026-01-05', id: 'a1' });
    expect(alunoNoContratoOriginal({ fee: 200 })).toEqual({ fee: 200 });
  });

  test('dia do vencimento sem erro de fuso', () => {
    expect(diaDoVencimento('2026-01-10')).toBe(10);
    expect(diaDoVencimento('2027-03-05T00:00:00')).toBe(5);
    expect(diaDoVencimento(null)).toBeNull();
  });
});
