import {
  podeEfetivar, podeReabrir, emMs, idParcelaRenovacao, prepararEfetivacao, gravacoesDaEfetivacao,
  patchReabrir, convitesACancelar, resumoDoLote, MOTIVO_SUBSTITUIDA,
} from '../utils/renovacaoEfetivacao';
import { STATUS } from '../utils/renovacao';
import { CAMPANHA_PADRAO_2027 } from '../config/renovacao';

const campanha = { ...CAMPANHA_PADRAO_2027, status: 'aberta', abertura: '2026-11-12', encerramento: '2026-12-18' };
const hoje = new Date('2026-12-01T12:00:00-03:00');
const noPrazo = { seconds: Date.parse('2026-12-01T15:00:00Z') / 1000 }; // Timestamp do Firestore
const foraDoPrazo = Date.parse('2026-12-20T15:00:00Z');

const student = { id: 'al-1', name: 'Ana Souza', status: 'ativo', course: 'Teens 3', professorId: 'p-1', fee: 200 };
const convite = (extra = {}) => ({
  codigo: 'abc123',
  anoLetivo: 2027,
  studentId: 'al-1',
  alunoNome: 'Ana Souza',
  mensalidadeBaseCentavos: 20000,
  mensalidadeNovaCentavos: 21400,
  descontoIrmao: false,
  status: STATUS.RESPONDIDA,
  resposta: { planoId: '12x', formaPagamento: 'PIX', diaVencimento: 10, respondidaEm: noPrazo, canal: 'link' },
  ...extra,
});
const parcela = (id, data, extra = {}) => ({ id, studentId: 'al-1', dueDate: `${data}T00:00:00`, valuePlanned: 200, valuePaid: 0, status: 'Pendente', ...extra });

describe('quem pode ser efetivado ou reaberto', () => {
  it('só respondido ou aguardando, e com resposta', () => {
    expect(podeEfetivar(convite())).toBe(true);
    expect(podeEfetivar(convite({ status: STATUS.AGUARDANDO }))).toBe(true);
    expect(podeEfetivar(convite({ status: STATUS.ABERTA }))).toBe(false);
    expect(podeEfetivar(convite({ status: STATUS.EFETIVADA }))).toBe(false);
    expect(podeEfetivar(convite({ resposta: undefined }))).toBe(false);
    expect(podeReabrir(convite())).toBe(true);
    expect(podeReabrir(convite({ status: STATUS.EFETIVADA }))).toBe(false);
  });

  it('emMs aceita Timestamp, número, Date e texto', () => {
    expect(emMs({ seconds: 10 })).toBe(10000);
    expect(emMs({ toMillis: () => 5 })).toBe(5);
    expect(emMs(7)).toBe(7);
    expect(emMs(new Date(9))).toBe(9);
    expect(emMs(null)).toBeNull();
  });

  it('id fixo das parcelas (repetir não duplica)', () => {
    expect(idParcelaRenovacao('abc', 1)).toBe('abc_01');
    expect(idParcelaRenovacao('abc', 12)).toBe('abc_12');
  });
});

describe('efetivar em dia', () => {
  it('12x no prazo: 12 parcelas de jan a dez com 3,5% e os campos da renovação', () => {
    const p = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: [parcela('x', '2026-11-10', { status: 'Pago', valuePaid: 200 })], hoje });
    expect(p.acao).toBe('efetivar');
    expect(p.calculo.mensalidade).toBe(21400);
    expect(p.calculo.desconto.id).toBe('renovacao_no_prazo');
    expect(p.calculo.valorPagamento).toBe(20651); // 214,00 × 0,965
    expect(p.novas).toHaveLength(12);
    expect(p.novas[0].id).toBe('abc123_01');
    expect(p.novas[0].dados).toMatchObject({
      studentId: 'al-1', studentName: 'Ana Souza', valuePlanned: 206.51, status: 'Pendente',
      dueDate: '2027-01-10T00:00:00', anoLetivo: 2027, origem: 'renovacao', renovacaoId: 'abc123',
      course: 'Teens 3', professorId: 'p-1', formaPagamentoPrevista: 'PIX',
    });
    expect(p.novas[11].dados.dueDate).toBe('2027-12-10T00:00:00');
    expect(p.cancelar).toEqual([]);
    expect(p.avisos).toEqual([]);
  });

  it('respondida fora do prazo: sem o desconto de renovação', () => {
    const p = prepararEfetivacao({ convite: convite({ resposta: { ...convite().resposta, respondidaEm: foraDoPrazo } }), campanha, student, hoje });
    expect(p.calculo.desconto).toBeNull();
    expect(p.calculo.valorPagamento).toBe(21400);
  });

  it('semestral e à vista: 2 e 1 pagamentos, jan e jul', () => {
    const sem = prepararEfetivacao({ convite: convite({ resposta: { ...convite().resposta, planoId: 'semestral', diaVencimento: 5 } }), campanha, student, hoje });
    expect(sem.novas.map((n) => n.dados.dueDate)).toEqual(['2027-01-05T00:00:00', '2027-07-05T00:00:00']);
    expect(sem.calculo.desconto.id).toBe('plano');
    const av = prepararEfetivacao({ convite: convite({ resposta: { ...convite().resposta, planoId: 'avista' } }), campanha, student, hoje });
    expect(av.novas).toHaveLength(1);
    expect(av.calculo.total).toBe(Math.round(21400 * 12 * 0.9));
  });

  it('irmão (10%) vence a renovação no prazo (3,5%) — nunca acumula', () => {
    const p = prepararEfetivacao({ convite: convite({ descontoIrmao: true }), campanha, student, hoje });
    expect(p.calculo.desconto.id).toBe('irmao');
    expect(p.calculo.valorPagamento).toBe(Math.round(21400 * 0.9));
  });
});

describe('contrato antigo que invade o ano novo', () => {
  const antigas = [
    parcela('a1', '2026-12-10'),
    parcela('a2', '2027-01-10'),
    parcela('a3', '2027-02-10'),
    parcela('a4', '2027-03-10', { status: 'cancelada' }),
  ];

  it('as em aberto de 2027 são canceladas; as de 2026 ficam', () => {
    const p = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: antigas, hoje });
    expect(p.acao).toBe('efetivar');
    expect(p.cancelar).toEqual(['a2', 'a3']);
    const g = gravacoesDaEfetivacao({ convite: convite(), previa: p, agora: 1, por: 'u1' });
    expect(g.cancelar[0]).toEqual({ id: 'a2', patch: { status: 'cancelada', canceledAt: 1, cancelReason: MOTIVO_SUBSTITUIDA(2027) } });
    expect(g.convite.efetivacao.canceladas).toEqual(['a2', 'a3']);
  });

  it('parcela de 2027 já paga trava até a secretaria marcar "já resolvi"', () => {
    const comPaga = [...antigas, parcela('a5', '2027-04-10', { status: 'Pago', valuePaid: 200 })];
    const travada = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: comPaga, hoje });
    expect(travada.acao).toBe('nenhuma');
    expect(travada.pagas.map((x) => x.id)).toEqual(['a5']);
    expect(travada.motivos[0]).toMatch(/já paga/);

    const resolvida = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: comPaga, hoje, opcoes: { pagasResolvidas: true } });
    expect(resolvida.acao).toBe('efetivar');
    expect(resolvida.cancelar).toEqual(['a2', 'a3']); // a paga não é cancelada
    const g = gravacoesDaEfetivacao({ convite: convite(), previa: resolvida, agora: 1 });
    expect(g.convite.efetivacao.pagasMantidas).toEqual(['a5']);
  });

  it('parcelas que já são da renovação não contam como antigas nem como pendência', () => {
    const jaRenovada = [parcela('r1', '2026-11-01', { origem: 'renovacao' })];
    const p = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: jaRenovada, hoje });
    expect(p.acao).toBe('efetivar');
    expect(p.pendencia.quantidade).toBe(0);
  });
});

describe('pendência (parcela vencida)', () => {
  const vencida = [parcela('v1', '2026-11-10')];

  it('respondida com pendência → aguardando regularização, nada de parcela', () => {
    const p = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: vencida, hoje });
    expect(p.acao).toBe('aguardar');
    expect(p.novas).toEqual([]);
    const g = gravacoesDaEfetivacao({ convite: convite(), previa: p, agora: 5, por: 'u' });
    expect(g.convite.status).toBe(STATUS.AGUARDANDO);
    expect(g.novas).toEqual([]);
    expect(g.aluno.status).toBe(STATUS.AGUARDANDO);
  });

  it('já aguardando e ainda devendo: nada a fazer', () => {
    const p = prepararEfetivacao({ convite: convite({ status: STATUS.AGUARDANDO }), campanha, student, parcelas: vencida, hoje });
    expect(p.acao).toBe('nenhuma');
    expect(p.motivos[0]).toMatch(/vencida/);
  });

  it('aguardando que quitou: efetiva com o desconto no prazo', () => {
    const quitou = [parcela('v1', '2026-11-10', { status: 'Pago', valuePaid: 200 })];
    const p = prepararEfetivacao({ convite: convite({ status: STATUS.AGUARDANDO }), campanha, student, parcelas: quitou, hoje });
    expect(p.acao).toBe('efetivar');
    expect(p.calculo.desconto.id).toBe('renovacao_no_prazo');
  });

  it('negociado (efetivar com pendência): perde o desconto no prazo, salvo "manter"', () => {
    const sem = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: vencida, hoje, opcoes: { efetivarComPendencia: true } });
    expect(sem.acao).toBe('efetivar');
    expect(sem.perdeuDescontoNoPrazo).toBe(true);
    expect(sem.calculo.desconto).toBeNull();
    expect(sem.calculo.valorPagamento).toBe(21400);

    const com = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: vencida, hoje, opcoes: { efetivarComPendencia: true, manterDescontoNoPrazo: true } });
    expect(com.perdeuDescontoNoPrazo).toBe(false);
    expect(com.calculo.desconto.id).toBe('renovacao_no_prazo');
    const g = gravacoesDaEfetivacao({ convite: convite(), previa: com, opcoes: { manterDescontoNoPrazo: true } });
    expect(g.convite.efetivacao.descontoNoPrazoMantido).toBe(true);
    expect(g.convite.efetivacao.comPendencia).toBe(true);
  });

  it('campanha sem exigir em dia: negociado mantém o desconto sozinho', () => {
    const c2 = { ...campanha, descontoRenovacaoNoPrazo: { ...campanha.descontoRenovacaoNoPrazo, exigeEmDia: false } };
    const p = prepararEfetivacao({ convite: convite(), campanha: c2, student, parcelas: vencida, hoje, opcoes: { efetivarComPendencia: true } });
    expect(p.calculo.desconto.id).toBe('renovacao_no_prazo');
  });
});

describe('travas', () => {
  it('aluno cancelado ou sumido não efetiva', () => {
    expect(prepararEfetivacao({ convite: convite(), campanha, student: { ...student, status: 'cancelado' }, hoje }).acao).toBe('nenhuma');
    expect(prepararEfetivacao({ convite: convite(), campanha, student: null, hoje }).acao).toBe('nenhuma');
  });

  it('convite já efetivado: nada a fazer (repetir não grava de novo)', () => {
    const p = prepararEfetivacao({ convite: convite({ status: STATUS.EFETIVADA }), campanha, student, hoje });
    expect(p.acao).toBe('nenhuma');
    expect(() => gravacoesDaEfetivacao({ convite: convite(), previa: p })).toThrow();
  });

  it('valor diferente do contrato assinado vira aviso', () => {
    const contrato = { valorPagamentoCentavos: 20000, totalCentavos: 240000 };
    const p = prepararEfetivacao({ convite: convite(), campanha, student, contrato, hoje });
    expect(p.diferenca).toEqual({ antes: { valorPagamento: 20000, total: 240000 }, depois: { valorPagamento: 20651, total: 20651 * 12 } });
    expect(p.avisos.join(' ')).toMatch(/diferente do contrato/);
    const igual = prepararEfetivacao({ convite: convite(), campanha, student, contrato: { valorPagamentoCentavos: 20651, totalCentavos: 20651 * 12 }, hoje });
    expect(igual.diferenca).toBeNull();
  });
});

describe('gravações', () => {
  it('efetivada: status, registro com valores e resumo no aluno', () => {
    const c = convite();
    const p = prepararEfetivacao({ convite: c, campanha, student, hoje });
    const g = gravacoesDaEfetivacao({ convite: c, previa: p, agora: 99, por: 'u1' });
    expect(g.novas).toHaveLength(12);
    expect(g.convite.status).toBe(STATUS.EFETIVADA);
    expect(g.convite.efetivacao).toMatchObject({
      planoId: '12x', formaPagamento: 'PIX', diaVencimento: 10, efetivadaEm: 99, efetivadaPor: 'u1',
      valores: { mensalidade: 21400, pagamentos: 12, valorPagamento: 20651 },
    });
    expect(g.convite.efetivacao.paymentIds[0]).toBe('abc123_01');
    expect(g.convite.entradaHistorico).toMatchObject({ evento: STATUS.EFETIVADA, parcelas: 12 });
    expect(g.aluno).toEqual({ status: STATUS.EFETIVADA, codigo: 'abc123', planoId: '12x', mensalidadeCentavos: 21400, em: 99 });
  });

  it('reabrir guarda a resposta anterior no histórico', () => {
    const r = patchReabrir(convite(), { agora: 3, por: 'u' });
    expect(r.status).toBe(STATUS.ABERTA);
    expect(r.entradaHistorico.respostaAnterior).toEqual({ planoId: '12x', formaPagamento: 'PIX', diaVencimento: 10, canal: 'link' });
    expect(() => patchReabrir(convite({ status: STATUS.EFETIVADA }))).toThrow();
  });

  it('cancelamento da matrícula encerra os convites em andamento e o efetivado', () => {
    const lista = [
      { codigo: '1', status: STATUS.EFETIVADA }, { codigo: '2', status: STATUS.ENVIADA },
      { codigo: '3', status: STATUS.CANCELADA }, { codigo: '4', status: STATUS.NAO_RENOVARA },
    ];
    expect(convitesACancelar(lista).map((c) => c.codigo)).toEqual(['1', '2']);
  });

  it('resumo do lote soma parcelas, canceladas e receita só de quem efetiva', () => {
    const ok = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: [parcela('a2', '2027-01-10')], hoje });
    const espera = prepararEfetivacao({ convite: convite(), campanha, student, parcelas: [parcela('v', '2026-10-10')], hoje });
    const r = resumoDoLote([{ previa: ok }, { previa: espera }]);
    expect(r.efetivar).toHaveLength(1);
    expect(r.aguardar).toHaveLength(1);
    expect(r.parcelasNovas).toBe(12);
    expect(r.canceladas).toBe(1);
    expect(r.receitaCentavos).toBe(20651 * 12);
  });
});

describe('descontos do aluno na efetivação (22/12)', () => {
  const fora = { ...convite().resposta, respondidaEm: foraDoPrazo };

  it('bolsista mantém a bolsa (vale o maior, não acumula com o no prazo)', () => {
    const p = prepararEfetivacao({ convite: convite({ bolsaPct: 20 }), campanha, student, hoje });
    expect(p.calculo.desconto.id).toBe('bolsa');
    expect(p.calculo.valorPagamento).toBe(17120); // 214,00 × 0,80
  });

  it('desconto especial do convite entra no cálculo', () => {
    const p = prepararEfetivacao({ convite: convite({ descontoEspecialPct: 10, resposta: fora }), campanha, student, hoje });
    expect(p.calculo.desconto.id).toBe('especial');
    expect(p.calculo.valorPagamento).toBe(19260);
  });

  it('renovação automática garante o no prazo mesmo efetivada depois do prazo', () => {
    const p = prepararEfetivacao({ convite: convite({ resposta: { ...fora, canal: 'automatica' } }), campanha, student, hoje });
    expect(p.calculo.desconto.id).toBe('renovacao_no_prazo');
    expect(p.calculo.valorPagamento).toBe(20651);
  });

  it('com pendência perde o no prazo, mas não a bolsa', () => {
    const vencida = parcela('v', '2026-11-10');
    const p = prepararEfetivacao({
      convite: convite({ bolsaPct: 3 }), campanha, student, parcelas: [vencida], hoje, opcoes: { efetivarComPendencia: true },
    });
    expect(p.perdeuDescontoNoPrazo).toBe(true);
    expect(p.calculo.desconto.id).toBe('bolsa');
  });
});
