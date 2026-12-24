/**
 * Ficha do aluno em PDF timbrado: dados organizados e PDF gerando de ponta a
 * ponta (inclusive com muitas parcelas, que quebram página).
 */

jest.mock('../assets/logo-speakup-azul.png', () => 'logo.png', { virtual: true });

const { TextEncoder, TextDecoder } = require('util');
if (typeof global.TextEncoder === 'undefined') global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === 'undefined') global.TextDecoder = TextDecoder;

beforeAll(() => {
  global.fetch = jest.fn(() => Promise.reject(new Error('sem rede no teste')));
});

const { dadosDaFicha, situacaoParcela, gerarFichaPDF } = require('../utils/fichaAluno');

const HOJE = new Date(2026, 10, 24); // 24/11/2026

const aluno = {
  id: 'a1', name: 'João & Maria', cpf: '52998224725', contact: '(32) 99999-0000',
  email: 'joao@teste.local', dataNascimento: '2012-03-05',
  cep: '36770-028', address: 'Rua Coronel Vieira, 45, Centro, Cataguases - MG',
  responsibleName: 'Ana Souza', responsibleCpf: '11144477735', responsibleContact: '(32) 98888-0000',
  course: 'TEENS', book: 'Out Loud 3', teacher: 'Vera', fee: 250, installments: 12,
  startDate: '2026-02-02', dueDate: '2026-02-10', matriculaDate: '2026-01-20', status: 'ativo',
};

const parcela = (n, extra = {}) => ({
  studentId: 'a1', installmentNum: n, year: 2026, month: n + 1,
  valuePlanned: 250, dueDate: `2026-${String(n + 1).padStart(2, '0')}-10`, status: 'Pendente', ...extra,
});

describe('situacaoParcela', () => {
  it('pago, cancelado, vencido pela data e pendente', () => {
    expect(situacaoParcela({ status: 'Pago', dueDate: '2026-01-10' }, '2026-11-24')).toBe('Pago');
    expect(situacaoParcela({ status: 'Cancelado' }, '2026-11-24')).toBe('Cancelado');
    expect(situacaoParcela({ status: 'cancelada', dueDate: '2026-01-10' }, '2026-11-24')).toBe('Cancelado');
    expect(situacaoParcela({ status: 'Pendente', dueDate: '2026-11-10' }, '2026-11-24')).toBe('Vencido');
    expect(situacaoParcela({ status: 'Atrasado', dueDate: '2026-12-10' }, '2026-11-24')).toBe('Vencido');
    expect(situacaoParcela({ status: 'Pendente', dueDate: '2026-12-10' }, '2026-11-24')).toBe('Pendente');
    expect(situacaoParcela({ status: 'Pendente', dueDate: '2026-11-24' }, '2026-11-24')).toBe('Pendente');
  });
});

describe('dadosDaFicha', () => {
  const pagamentos = [
    parcela(2, { status: 'Pago', valuePaid: 250 }),
    parcela(1, { status: 'Pago', valuePaid: 240 }),
    parcela(10), // nov/2026, vence 10/11 → vencida
    parcela(11), // dez/2026 → pendente
    { ...parcela(1), studentId: 'outro' },
  ];
  const f = dadosDaFicha(aluno, pagamentos, HOJE);

  it('só as parcelas do aluno, em ordem', () => {
    expect(f.parcelas.map((p) => p.num)).toEqual(['1', '2', '10', '11']);
    expect(f.parcelas[0].ref).toBe('Fev/2026');
  });

  it('totais de pagas, em aberto e vencidas', () => {
    expect(f.totais).toEqual({
      pagas: 2, totalPago: 490, abertas: 2, totalAberto: 500, vencidas: 1, totalVencido: 250,
    });
  });

  it('formata CPF, datas e o dia de vencimento sem pular de fuso', () => {
    const tudo = Object.fromEntries([...f.aluno, ...f.curso].flat());
    expect(tudo.CPF).toBe('529.982.247-25');
    expect(tudo['Data de nascimento']).toBe('05/03/2012');
    expect(tudo.Vencimento).toBe('dia 10');
    expect(tudo.Mensalidade).toBe('R$ 250,00');
    expect(tudo.CEP).toBe('36770-028');
    expect(tudo['Endereço']).toBe('Rua Coronel Vieira, 45, Centro, Cataguases - MG');
  });

  it('sem responsável, o bloco some; vazio vira travessão', () => {
    const g = dadosDaFicha({ id: 'x', name: 'Ana' }, [], HOJE);
    expect(g.responsavel).toBeNull();
    expect(Object.fromEntries(g.aluno.flat()).CPF).toBe('—');
    expect(g.parcelas).toEqual([]);
  });

  it('cancelado', () => {
    const g = dadosDaFicha({ ...aluno, status: 'cancelado', cancelDate: '2026-08-15' }, [], HOJE);
    expect(g.cancelado).toBe(true);
    expect(g.cancelamento).toBe('15/08/2026');
  });
});

describe('gerarFichaPDF', () => {
  it('gera o PDF com poucas e com muitas parcelas (quebra de página)', async () => {
    const curto = await gerarFichaPDF(aluno, [parcela(1)], { retornarBlob: true, hoje: HOJE });
    expect(curto).toBeTruthy();

    const muitas = Array.from({ length: 48 }, (_, i) => parcela(i + 1, { year: 2023 + Math.floor(i / 12), month: (i % 12) + 1 }));
    const longo = await gerarFichaPDF(aluno, muitas, { retornarBlob: true, hoje: HOJE });
    expect(longo.size).toBeGreaterThan(curto.size);
  });

  it('aluno sem parcelas nem responsável também gera', async () => {
    await expect(gerarFichaPDF({ id: 'x', name: 'Ana' }, [], { retornarBlob: true, hoje: HOJE })).resolves.toBeTruthy();
  });
});
