// Bug de 17/12/2026: aluno que pagou 2026 à vista (fee = valor do ano, 1 parcela)
// recebia convite de 12x com o valor do ano reajustado (R$ 2.588 → 12x R$ 2.769).
import { pagamentoDoAnoInteiro, opcoesDePlano } from '../utils/renovacao';
import { montarLinhas } from '../utils/renovacaoPainel';
import { montarConvite, patchMensalidadeBase, conviteComValorDoAno } from '../utils/renovacaoEnvio';
import { CAMPANHA_PADRAO_2027 } from '../config/renovacao';

const campanha = { ...CAMPANHA_PADRAO_2027, abertura: '2026-11-16', encerramento: '2026-12-18' };
const hoje = new Date(2026, 11, 17);
const agora = hoje.getTime();

const parcela = (studentId, dueDate, valuePlanned, extra = {}) => ({
  id: `${studentId}-${dueDate}`, studentId, dueDate, valuePlanned, valuePaid: valuePlanned, status: 'Pago', ...extra,
});

const students = [
  { id: 'avista', name: 'Aluno À Vista', status: 'ativo', fee: 2588, installments: 1, course: 'Teens 2' },
  { id: 'semestral', name: 'Aluno Semestral', status: 'ativo', fee: 1300, installments: 2, course: 'Kids 2' },
  { id: 'mensal', name: 'Aluno Mensal', status: 'ativo', fee: 250, installments: 12, course: 'Teens 1' },
  // VIP caro que paga mês a mês: continua como estava (revisão manual)
  { id: 'vip', name: 'Aluno VIP', status: 'ativo', fee: 1200, installments: 12, course: 'VIP - Adulto' },
  // Cadastro diz 1 parcela, mas o ano tem 10 parcelas: não arrisca
  { id: 'confuso', name: 'Aluno Confuso', status: 'ativo', fee: 900, installments: 1, course: 'Adults' },
  // 1 parcela pequena (ex.: reforço avulso): não é o ano inteiro
  { id: 'avulso', name: 'Aluno Avulso', status: 'ativo', fee: 150, installments: 1, course: 'Reforço' },
];
const payments = [
  parcela('avista', '2026-01-10', 2588),
  parcela('avista', '2025-12-10', 300), // ano anterior não conta
  parcela('semestral', '2026-01-10', 1300),
  parcela('semestral', '2026-07-10', 1300),
  ...Array.from({ length: 12 }, (_, i) => parcela('mensal', `2026-${String(i + 1).padStart(2, '0')}-10`, 250)),
  ...Array.from({ length: 10 }, (_, i) => parcela('confuso', `2026-${String(i + 3).padStart(2, '0')}-10`, 900)),
];
const linhas = montarLinhas({ students, payments, turmas: [], campanha, hoje });
const linha = (id) => linhas.find((l) => l.id === id);
const doAluno = (id) => payments.filter((p) => p.studentId === id);

describe('pagamentoDoAnoInteiro', () => {
  it('à vista: mensalidade equivalente sem o desconto de 10% do à vista', () => {
    expect(pagamentoDoAnoInteiro(students[0], doAluno('avista'), campanha)).toEqual({
      mensalidade: 23963, pagamentos: 1, valorPagamento: 258800, descontoPct: 10, rotulo: 'À vista',
    });
  });

  it('semestralidade: 2 pagamentos, sem o desconto de 5%', () => {
    expect(pagamentoDoAnoInteiro(students[1], doAluno('semestral'), campanha)).toMatchObject({
      mensalidade: 22807, pagamentos: 2, valorPagamento: 130000, descontoPct: 5,
    });
  });

  it('quem paga mês a mês, VIP caro, cadastro incoerente ou valor baixo: null', () => {
    ['mensal', 'vip', 'confuso', 'avulso'].forEach((id) => {
      expect(pagamentoDoAnoInteiro(students.find((s) => s.id === id), doAluno(id), campanha)).toBeNull();
    });
  });
});

describe('painel e convite de quem pagou o ano de uma vez', () => {
  it('a base é a mensalidade equivalente, não o valor do ano', () => {
    expect(linha('avista')).toMatchObject({
      mensalidadeAtual: 23963,
      mensalidadeNova: 25640, // +7%
      pagamentoAtual: { pagamentos: 1, valorPagamento: 258800, descontoPct: 10, rotulo: 'À vista' },
      revisarValor: true, // a secretaria confere antes de enviar
    });
    expect(linha('mensal')).toMatchObject({ mensalidadeAtual: 25000, pagamentoAtual: null });
    expect(linha('vip')).toMatchObject({ mensalidadeAtual: 120000, pagamentoAtual: null, revisarValor: true });
  });

  it('renovando à vista, paga o valor de 2026 + 7%; o 12x é mensal, não o ano 12 vezes', () => {
    const { opcoes } = opcoesDePlano({ campanha, mensalidadeBaseCentavos: linha('avista').mensalidadeAtual });
    const avista = opcoes.find((o) => o.planoId === 'avista');
    const p12 = opcoes.find((o) => o.planoId === '12x');
    expect(avista.total).toBe(276912); // 2.588 × 1,07 ≈ 2.769,12
    expect(p12).toMatchObject({ pagamentos: 12, valorPagamento: 25640 });
  });

  it('o convite novo guarda como foi pago e a base certa', () => {
    const c = montarConvite({ codigo: 'c1', student: students[0], linha: linha('avista'), campanha, por: 'uid', agora });
    expect(c).toMatchObject({
      mensalidadeAtualCentavos: 23963, mensalidadeBaseCentavos: 23963, mensalidadeNovaCentavos: 25640,
      pagamentoAtual: { pagamentos: 1, valorPagamento: 258800 },
    });
    expect(conviteComValorDoAno({ ...linha('avista'), convite: c })).toBe(false);
    const mensal = montarConvite({ codigo: 'c2', student: students[2], linha: linha('mensal'), campanha, por: 'uid', agora });
    expect(mensal).not.toHaveProperty('pagamentoAtual');
  });

  it('convite antigo (gerado com o valor do ano) é apontado e o ajuste corrige tudo', () => {
    const antigo = {
      codigo: 'c0', status: 'enviada', anoLetivo: 2027,
      mensalidadeAtualCentavos: 258800, mensalidadeBaseCentavos: 258800, mensalidadeNovaCentavos: 276916,
    };
    const l = { ...linha('avista'), convite: antigo };
    expect(conviteComValorDoAno(l)).toBe(true);

    const p = patchMensalidadeBase(antigo, 239.63, campanha, { agora, linha: l });
    expect(p).toMatchObject({
      mensalidadeBaseCentavos: 23963, mensalidadeNovaCentavos: 25640, mensalidadeAtualCentavos: 23963,
      pagamentoAtual: { valorPagamento: 258800 }, revisarValor: false,
    });
    expect(conviteComValorDoAno({ ...l, convite: { ...antigo, ...p } })).toBe(false);
  });

  it('ajuste comum (sem linha de ano inteiro) não mexe na mensalidade atual', () => {
    const c = { status: 'gerada', mensalidadeAtualCentavos: 120000, mensalidadeBaseCentavos: 120000 };
    const p = patchMensalidadeBase(c, 1250, campanha, { agora, linha: linha('vip') });
    expect(p).not.toHaveProperty('mensalidadeAtualCentavos');
    expect(p).not.toHaveProperty('pagamentoAtual');
  });
});
