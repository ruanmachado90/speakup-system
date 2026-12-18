import {
  podeRenovarAutomatico, podeDesfazerAutomatica, sugestaoAutomatica, calculoAutomatico, validarEscolhaAutomatica,
  patchRenovacaoAutomatica, conviteAutomatico, patchDesfazerAutomatica, mensagemRenovacaoAutomatica, CANAL_AUTOMATICA,
} from '../utils/renovacaoAutomatica';
import { montarConvite } from '../utils/renovacaoEnvio';
import { pagamentoHabitual, precisaRevisar, resumoPainel, filtrarLinhas, contarPorSituacao } from '../utils/renovacaoPainel';
import { STATUS, descontoAplicavel, opcoesDePlano } from '../utils/renovacao';
import { CAMPANHA_PADRAO_2027 } from '../config/renovacao';

const campanha = { ...CAMPANHA_PADRAO_2027, abertura: '2026-11-16', encerramento: '2026-12-18' };
const agora = new Date(2026, 11, 17, 10).getTime();
const depoisDoPrazo = new Date(2027, 0, 5, 10).getTime();

const linha = (extra = {}) => ({
  id: 'al-1', nome: 'Carlos Souza', responsavel: '', telefone: '32999990000', curso: 'Adulto B1',
  mensalidadeAtual: 30000, mensalidadeNova: 32100, pagamentoAtual: null,
  habitual: { dia: 15, forma: 'PIX' }, pendencia: { quantidade: 0, valor: 0 }, revisarValor: false,
  antigas: { cancelar: 0, bloqueiam: 0 }, turmas: ['Adultos seg/qua 19h'], convite: null, ...extra,
});
const student = { id: 'al-1', name: 'Carlos Souza', status: 'ativo', dataNascimento: '1990-03-01' };

describe('desconto de renovação garantido', () => {
  it('sem a garantia, depois do prazo não há desconto; com ela, há', () => {
    expect(descontoAplicavel({ campanha, planoId: '12x', respondidaEm: depoisDoPrazo })).toBeNull();
    expect(descontoAplicavel({ campanha, planoId: '12x', respondidaEm: depoisDoPrazo, noPrazoGarantido: true }))
      .toMatchObject({ id: 'renovacao_no_prazo', pct: 3.5 });
    expect(descontoAplicavel({ campanha, planoId: '12x', respondidaEm: null, noPrazoGarantido: true }))
      .toMatchObject({ id: 'renovacao_no_prazo' });
  });

  it('não muda quem não pediu a garantia (link no prazo continua igual)', () => {
    const a = opcoesDePlano({ campanha, mensalidadeBaseCentavos: 30000, respondidaEm: agora });
    const b = opcoesDePlano({ campanha, mensalidadeBaseCentavos: 30000, respondidaEm: agora, noPrazoGarantido: true });
    expect(b).toEqual(a);
  });
});

describe('pagamentoHabitual', () => {
  it('dia da parcela mais recente e forma da última paga', () => {
    expect(pagamentoHabitual([
      { dueDate: '2026-10-15', status: 'Pago', paymentMethod: 'Boleto' },
      { dueDate: '2026-11-15', status: 'Pago', paymentMethod: 'PIX' },
      { dueDate: '2026-12-15', status: 'Pendente' },
      { dueDate: '2027-01-05', status: 'cancelada' },
    ])).toEqual({ dia: 15, forma: 'PIX' });
    expect(pagamentoHabitual([])).toEqual({ dia: null, forma: null });
  });
});

describe('sugestaoAutomatica', () => {
  it('12x com dia e forma de hoje', () => {
    expect(sugestaoAutomatica(linha(), campanha)).toEqual({ planoId: '12x', formaPagamento: 'PIX', diaVencimento: 15 });
  });

  it('quem pagou à vista ou semestral continua no mesmo plano', () => {
    expect(sugestaoAutomatica(linha({ pagamentoAtual: { pagamentos: 1 } }), campanha).planoId).toBe('avista');
    expect(sugestaoAutomatica(linha({ pagamentoAtual: { pagamentos: 2 } }), campanha).planoId).toBe('semestral');
  });

  it('dia fora da campanha vai para o mais próximo; forma desconhecida vai para a primeira', () => {
    expect(sugestaoAutomatica(linha({ habitual: { dia: 20, forma: 'Cartão' } }), campanha))
      .toEqual({ planoId: '12x', formaPagamento: 'PIX', diaVencimento: 15 });
    expect(sugestaoAutomatica(linha({ habitual: { dia: 7, forma: 'boleto' } }), campanha))
      .toMatchObject({ formaPagamento: 'Boleto', diaVencimento: 5 });
    expect(sugestaoAutomatica(linha({ habitual: { dia: null, forma: null } }), campanha).diaVencimento).toBe(10);
  });
});

describe('calculoAutomatico', () => {
  it('12x com o desconto de renovação, sobre a mensalidade reajustada', () => {
    const c = calculoAutomatico(linha(), campanha, '12x');
    expect(c.mensalidade).toBe(32100);
    expect(c.desconto).toMatchObject({ id: 'renovacao_no_prazo', pct: 3.5 });
    expect(c.valorPagamento).toBe(Math.round(32100 * 0.965));
  });

  it('usa a base do convite (valor ajustado) e o desconto de irmão quando maior', () => {
    const convite = { mensalidadeBaseCentavos: 20000, descontoIrmao: true };
    const c = calculoAutomatico(linha({ convite }), campanha, '12x');
    expect(c.mensalidade).toBe(21400);
    expect(c.desconto.id).toBe('irmao');
  });
});

describe('gravação', () => {
  const escolha = { planoId: '12x', formaPagamento: 'PIX', diaVencimento: '15' };

  it('valida plano, forma e dia', () => {
    expect(validarEscolhaAutomatica({ planoId: '12x', formaPagamento: 'PIX', diaVencimento: 15 }, campanha)).toEqual([]);
    expect(validarEscolhaAutomatica({ planoId: 'x', formaPagamento: 'Cartão', diaVencimento: 20 }, campanha)).toHaveLength(3);
  });

  it('convite sem resposta vira respondido pelo canal automático', () => {
    const c = { ...montarConvite({ codigo: 'c1', student, linha: linha(), campanha, agora }), status: STATUS.ENVIADA };
    const p = patchRenovacaoAutomatica(c, escolha, { agora, por: 'uid' });
    expect(p).toEqual({
      status: STATUS.RESPONDIDA,
      resposta: { planoId: '12x', formaPagamento: 'PIX', diaVencimento: 15, canal: CANAL_AUTOMATICA },
      entradaHistorico: { evento: STATUS.RESPONDIDA, canal: CANAL_AUTOMATICA, em: agora, por: 'uid' },
    });
  });

  it('recusa quem já respondeu ou não renova', () => {
    [STATUS.RESPONDIDA, STATUS.NAO_RENOVARA, STATUS.EFETIVADA].forEach((status) => {
      expect(podeRenovarAutomatico({ status })).toBe(false);
      expect(() => patchRenovacaoAutomatica({ status, alunoNome: 'X' }, escolha)).toThrow('já respondeu');
    });
    expect(podeRenovarAutomatico(null)).toBe(true);
  });

  it('quem não tinha convite ganha um já respondido', () => {
    const c = conviteAutomatico({ codigo: 'c2', student, linha: linha(), campanha, escolha, por: 'uid', agora });
    expect(c).toMatchObject({ codigo: 'c2', studentId: 'al-1', status: STATUS.RESPONDIDA, resposta: { canal: CANAL_AUTOMATICA, diaVencimento: 15 } });
    expect(c.historico).toEqual([{ evento: STATUS.RESPONDIDA, canal: CANAL_AUTOMATICA, em: agora, por: 'uid' }]);
  });

  it('desfazer volta para onde estava e apaga a resposta; o link não pode ser desfeito', () => {
    const base = { status: STATUS.RESPONDIDA, resposta: { canal: CANAL_AUTOMATICA } };
    expect(patchDesfazerAutomatica(base, { agora }).status).toBe(STATUS.GERADA);
    expect(patchDesfazerAutomatica({ ...base, enviosQtd: 1 }, { agora }).status).toBe(STATUS.ENVIADA);
    expect(patchDesfazerAutomatica({ ...base, enviosQtd: 1, abertaEm: 1 }, { agora })).toMatchObject({ status: STATUS.ABERTA, apagar: ['resposta'] });
    expect(podeDesfazerAutomatica({ status: STATUS.RESPONDIDA, resposta: { canal: 'link' } })).toBe(false);
    expect(() => patchDesfazerAutomatica({ status: STATUS.EFETIVADA, resposta: { canal: CANAL_AUTOMATICA } })).toThrow();
  });
});

describe('mensagem para a família', () => {
  it('traz plano, valor, forma, 1º vencimento e a condição do desconto', () => {
    const m = mensagemRenovacaoAutomatica({ linha: linha(), escolha: { planoId: '12x', formaPagamento: 'PIX', diaVencimento: 15 }, campanha });
    expect(m).toContain('Olá, Carlos!');
    expect(m).toContain('matrícula de *Carlos Souza* na SpeakUp foi renovada para 2027');
    expect(m).toContain('*Plano:* 12 parcelas');
    expect(m).toContain(`*Valor:* 12x de ${(Math.round(32100 * 0.965) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`);
    expect(m).toContain('*1º vencimento:* 15/01/2027');
    expect(m).toContain('pagar a 1ª parcela até 10/01/2027');
  });

  it('fala com o responsável quando há; à vista sai como pagamento único', () => {
    const m = mensagemRenovacaoAutomatica({
      linha: linha({ nome: 'Ana Lima', responsavel: 'Paula Lima' }),
      escolha: { planoId: 'avista', formaPagamento: 'PIX', diaVencimento: 5 },
      campanha,
    });
    expect(m).toContain('Olá, Paula!');
    expect(m).toContain('(pagamento único)');
    expect(m).not.toContain('pagar a 1ª parcela');
  });
});

describe('painel: revisar valor e renovação automática', () => {
  const l = (convite, revisarValor = true) => ({ ...linha({ revisarValor }), convite });

  it('com convite vale a marca do convite (some quando a secretaria ajusta)', () => {
    expect(precisaRevisar(l(null))).toBe(true);
    expect(precisaRevisar(l({ status: STATUS.GERADA, revisarValor: true }))).toBe(true);
    expect(precisaRevisar(l({ status: STATUS.GERADA, revisarValor: false }))).toBe(false);
    expect(precisaRevisar(l({ status: STATUS.NAO_RENOVARA, revisarValor: true }))).toBe(false);
  });

  it('card, filtro e chip contam a renovação automática', () => {
    const linhas = [
      l({ status: STATUS.RESPONDIDA, revisarValor: false, resposta: { canal: CANAL_AUTOMATICA } }),
      l({ status: STATUS.RESPONDIDA, revisarValor: false, resposta: { canal: 'link' } }),
      l({ status: STATUS.GERADA, revisarValor: false }),
    ];
    const r = resumoPainel(linhas);
    expect(r).toMatchObject({ responderam: 2, automaticas: 1, revisarValor: 0 });
    expect(filtrarLinhas(linhas, { situacao: 'automatica' })).toHaveLength(1);
    expect(contarPorSituacao(linhas)).toMatchObject({ respondeu: 2, automatica: 1, todas: 3 });
  });
});
