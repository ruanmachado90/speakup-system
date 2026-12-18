import { irmaosPorResponsavel, descontoAplicavel, descontosExtras, opcoesDePlano, STATUS } from '../utils/renovacao';
import { patchDescontoEspecial, irmaosSemDesconto, patchIrmaoAutomatico, patchIrmao } from '../utils/renovacaoEnvio';
import { montarLinhas, precisaRevisar } from '../utils/renovacaoPainel';
import { lerBolsa, valorComBolsa } from '../utils/bolsa';
import { CAMPANHA_PADRAO_2027 } from '../config/renovacao';

const campanha = { ...CAMPANHA_PADRAO_2027, abertura: '2026-11-16', encerramento: '2026-12-15' };

describe('irmãos pelo responsável', () => {
  test('acha pelo CPF, pelo telefone (com ou sem 55/DDD) e pelo nome', () => {
    const r = irmaosPorResponsavel([
      { id: 'a', responsibleName: 'Ana Souza', responsibleCpf: '111.222.333-44' },
      { id: 'b', responsibleName: 'Ana S.', responsibleCpf: '11122233344' },
      { id: 'c', responsibleName: 'Carlos Lima', responsibleContact: '(32) 99999-1234' },
      { id: 'd', responsibleName: 'C. Lima', responsibleContact: '+55 32 99999-1234' },
      { id: 'e', responsibleName: 'Márcia  Rocha' },
      { id: 'f', responsibleName: 'marcia rocha' },
    ]);
    expect(r.a).toEqual(['b']);
    expect(r.c).toEqual(['d']);
    expect(r.e).toEqual(['f']);
  });

  test('liga em cadeia: CPF com um, telefone com outro', () => {
    const r = irmaosPorResponsavel([
      { id: 'a', responsibleName: 'Ana Souza', responsibleCpf: '11122233344' },
      { id: 'b', responsibleName: 'Ana', responsibleCpf: '11122233344', responsibleContact: '32988887777' },
      { id: 'c', responsibleName: 'Pai', responsibleContact: '(32) 98888-7777' },
    ]);
    expect(r.a.sort()).toEqual(['b', 'c']);
    expect(r.c.sort()).toEqual(['a', 'b']);
  });

  test('adulto sem responsável não vira irmão (mesmo telefone); nome de uma palavra não liga', () => {
    const r = irmaosPorResponsavel([
      { id: 'a', contact: '32999991234' },
      { id: 'b', contact: '32999991234' },
      { id: 'c', responsibleName: 'Maria' },
      { id: 'd', responsibleName: 'Maria' },
    ]);
    expect(r).toEqual({});
  });
});

describe('descontos extras (bolsa e especial) não acumulam', () => {
  test('lista só os que têm %', () => {
    expect(descontosExtras({ bolsaPct: 30, descontoEspecialPct: 0 })).toEqual([{ id: 'bolsa', nome: 'Bolsa de estudos', pct: 30 }]);
    expect(descontosExtras(null)).toEqual([]);
  });

  test('vale o maior entre plano, no prazo, irmão e extras', () => {
    const base = { campanha, planoId: '12x', respondidaEm: null, noPrazoGarantido: true, irmao: true };
    const semExtra = descontoAplicavel(base);
    expect(descontoAplicavel({ ...base, extras: descontosExtras({ descontoEspecialPct: 1 }) }).id).toBe(semExtra.id);
    const bolsa = descontoAplicavel({ ...base, extras: descontosExtras({ bolsaPct: 50, descontoEspecialPct: 20 }) });
    expect(bolsa).toMatchObject({ id: 'bolsa', pct: 50 });
  });

  test('bolsa integral zera o plano', () => {
    const { opcoes: [p] } = opcoesDePlano({ campanha, mensalidadeBaseCentavos: 20000, respondidaEm: null, extras: descontosExtras({ bolsaPct: 100 }) });
    expect(p.desconto.id).toBe('bolsa');
    expect(p.total).toBe(0);
  });
});

describe('desconto especial da secretaria', () => {
  const convite = { codigo: 'x1', studentId: 's1', anoLetivo: 2027, status: STATUS.ENVIADA };

  test('grava % no convite e o motivo só na nota interna', () => {
    const p = patchDescontoEspecial(convite, '12,5', ' Funcionária ', { agora: 1, por: 'u' });
    expect(p.descontoEspecialPct).toBe(12.5);
    expect(p.notaDesconto).toMatchObject({ motivo: 'Funcionária', pct: 12.5, conviteCodigo: 'x1', studentId: 's1' });
    expect(JSON.stringify({ ...p, notaDesconto: undefined })).not.toContain('Funcionária');
  });

  test('0 retira (e apaga a nota); exige motivo; limita 0–100; não mexe depois da resposta', () => {
    expect(patchDescontoEspecial(convite, 0, '').notaDesconto).toBeNull();
    expect(() => patchDescontoEspecial(convite, 10, '  ')).toThrow(/motivo/);
    expect(() => patchDescontoEspecial(convite, 120, 'x')).toThrow(/entre/);
    expect(() => patchDescontoEspecial(convite, 'abc', 'x')).toThrow(/entre/);
    expect(() => patchDescontoEspecial({ ...convite, status: STATUS.RESPONDIDA }, 10, 'x')).toThrow(/respondeu/);
  });
});

describe('desconto de irmão automático em convites antigos', () => {
  const conv = (extra) => ({ codigo: 'c', status: STATUS.ENVIADA, ...extra });
  test('pega só irmão reconhecido, sem desconto, sem escolha manual e ainda sem resposta', () => {
    const linhas = [
      { id: 1, irmaos: ['X'], convite: conv() },
      { id: 2, irmaos: ['X'], convite: conv({ descontoIrmao: true }) },
      { id: 3, irmaos: ['X'], convite: conv({ descontoIrmaoManual: true }) },
      { id: 4, irmaos: ['X'], convite: conv({ status: STATUS.RESPONDIDA }) },
      { id: 5, irmaos: [], convite: conv() },
      { id: 6, irmaos: ['X'], convite: null },
    ];
    expect(irmaosSemDesconto(linhas).map((l) => l.id)).toEqual([1]);
  });

  test('o automático liga; o manual marca a escolha da secretaria', () => {
    expect(patchIrmaoAutomatico(conv())).toMatchObject({ descontoIrmao: true, entradaHistorico: { evento: 'irmao_reconhecido' } });
    expect(patchIrmao(conv(), false)).toMatchObject({ descontoIrmao: false, descontoIrmaoManual: true });
  });
});

describe('bolsista no painel', () => {
  const hoje = new Date(2026, 10, 20);
  const aluno = (extra) => ({ id: 'b1', name: 'Bia Bolsista', status: 'ativo', course: 'Kids', fee: 150, installments: 12, ...extra });
  const linha = (extra) => montarLinhas({ students: [aluno(extra)], payments: [], turmas: [], campanha, hoje })[0];

  test('parte do valor cheio + reajuste e aplica a bolsa', () => {
    const l = linha({ bolsaPct: 50, valorCheio: 300 });
    expect(l.bolsaPct).toBe(50);
    expect(l.bolsaSemValorCheio).toBe(false);
    expect(l.parcela12NoPrazo).toBe(Math.round(Math.round(30000 * (1 + campanha.reajustePct / 100)) * 0.5));
  });

  test('bolsa sem valor cheio cai em Revisar valor', () => {
    const l = linha({ bolsaPct: 50 });
    expect(l.bolsaSemValorCheio).toBe(true);
    expect(l.bolsaPct).toBe(0);
    expect(precisaRevisar(l)).toBe(true);
  });
});

describe('campos de bolsa do cadastro', () => {
  const fd = (o) => ({ has: (k) => k in o, get: (k) => o[k] });
  test('lê, limita e arredonda', () => {
    expect(lerBolsa(fd({ bolsaPct: '150', valorCheio: '1.234,56' }))).toEqual({ bolsaPct: 100, valorCheio: 1234.56 });
    expect(lerBolsa(fd({ bolsaPct: '', valorCheio: '' }))).toEqual({ bolsaPct: 0, valorCheio: 0 });
    expect(lerBolsa(fd({}))).toEqual({});
  });
  test('valor com bolsa', () => {
    expect(valorComBolsa(300, 50)).toBe(150);
    expect(valorComBolsa(299.9, 33.33)).toBe(199.94);
  });
});

describe('valor da linha segue o convite', () => {
  test('desconto especial, irmão e base ajustada do convite entram no 12x', async () => {
    const { parcela12DoConvite } = await import('../utils/renovacaoPainel');
    const base = { mensalidadeBaseCentavos: 20000, mensalidadeNovaCentavos: 21400 };
    const noPrazo = parcela12DoConvite(base, campanha);
    expect(parcela12DoConvite({ ...base, descontoEspecialPct: 20 }, campanha)).toBe(Math.round(21400 * 0.8));
    expect(parcela12DoConvite({ ...base, descontoEspecialPct: 1 }, campanha)).toBe(noPrazo);
    expect(parcela12DoConvite({ mensalidadeBaseCentavos: 30000 }, campanha)).toBeGreaterThan(noPrazo);
  });
});
