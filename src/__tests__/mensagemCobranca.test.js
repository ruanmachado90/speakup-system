import { pagadorDaParcela, parcelasDaFamilia, mensagemCobranca, cobrancaWhatsApp } from '../utils/mensagemCobranca';

const hoje = new Date(2026, 11, 23);
const origem = 'https://gestao.exemplo';
const resp = { responsibleName: 'Marina Ferreira', responsibleContact: '(32) 99999-1234', familiaId: 'f1' };
const students = [
  { id: 'a', name: 'Alice Ferreira', ...resp },
  { id: 'b', name: 'Bento Ferreira', ...resp },
  { id: 'c', name: 'Carlos Adulto', contact: '(32) 98888-0000' },
];
const p = (id, studentId, dueDate, extra = {}) => ({ id, studentId, dueDate: `${dueDate}T00:00:00`, valuePlanned: 200, status: 'Pendente', ...extra });
const payments = [
  p('a1', 'a', '2027-01-10', { valuePlanned: 202.23 }),
  p('b1', 'b', '2027-01-10', { valuePlanned: 178.9 }),
  p('b0', 'b', '2026-12-10', { status: 'Pago' }),
  p('c1', 'c', '2026-12-20'),
];

describe('quem paga', () => {
  it('responsável primeiro; adulto paga a própria', () => {
    expect(pagadorDaParcela(payments[0], students)).toMatchObject({ pagador: 'Marina Ferreira', aluno: 'Alice Ferreira', temResponsavel: true });
    expect(pagadorDaParcela(payments[3], students)).toMatchObject({ pagador: 'Carlos Adulto', temResponsavel: false });
  });
});

describe('irmãos juntos', () => {
  it('mesma família e mesmo dia, em aberto', () => {
    expect(parcelasDaFamilia(payments[1], payments, students).map((x) => x.id)).toEqual(['a1', 'b1']);
    expect(parcelasDaFamilia(payments[2], payments, students).map((x) => x.id)).toEqual(['b0']); // paga: sozinha
    expect(parcelasDaFamilia(payments[3], payments, students).map((x) => x.id)).toEqual(['c1']);
  });

  it('dia diferente não junta', () => {
    const outra = [...payments.slice(1), p('a1', 'a', '2027-01-05')];
    expect(parcelasDaFamilia(payments[1], outra, students).map((x) => x.id)).toEqual(['b1']);
  });
});

describe('texto', () => {
  it('família: cada filho com o link e o total', () => {
    const t = mensagemCobranca({ parcelas: parcelasDaFamilia(payments[0], payments, students), students, origem, hoje });
    expect(t).toContain('Olá, Marina!');
    expect(t).toContain('*Alice*: R$\u00a0202,23\nhttps://gestao.exemplo/pagamento/a1');
    expect(t).toContain('*Bento*: R$\u00a0178,90');
    expect(t).toContain('*Total: R$\u00a0381,13*');
    expect(t).toContain('As mensalidades dos seus filhos vencem em *10/01* (daqui a 18 dias)');
  });

  it('um filho: diz de quem é a mensalidade', () => {
    const t = mensagemCobranca({ parcelas: [payments[0]], students, origem, hoje });
    expect(t).toContain('A mensalidade de *Alice* no valor de *R$\u00a0202,23*');
  });

  it('adulto vencido: "a sua mensalidade" e há quantos dias', () => {
    const t = mensagemCobranca({ parcelas: [payments[3]], students, origem, hoje });
    expect(t).toMatch(/^\*Cobrança vencida\*/);
    expect(t).toContain('A sua mensalidade no valor de *R$\u00a0200,00* venceu em *20/12* (há 3 dias)');
  });

  it('descrição própria e Pix entram; a padrão não', () => {
    const t = mensagemCobranca({ parcelas: [p('x', 'c', '2026-12-23', { description: 'Material didático', pixCode: '000201PIX' })], students, origem, hoje });
    expect(t).toContain('(Material didático)');
    expect(t).toContain('vence *hoje (23/12)*');
    expect(t).toContain('*Pix copia e cola:*\n000201PIX');
    expect(mensagemCobranca({ parcelas: [p('y', 'c', '2027-01-01', { description: 'Mensalidade - SpeakUp' })], students, origem, hoje })).not.toContain('(Mensalidade');
  });

  it('WhatsApp vai para o telefone do responsável', () => {
    expect(cobrancaWhatsApp(payments[0], { payments, students, origem, hoje }).url).toMatch(/^https:\/\/wa\.me\/5532999991234\?text=/);
    expect(cobrancaWhatsApp(payments[3], { payments, students, origem, hoje }).url).toMatch(/^https:\/\/wa\.me\/5532988880000\?/);
  });
});
