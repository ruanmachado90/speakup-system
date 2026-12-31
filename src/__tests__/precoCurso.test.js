import {
  CONDICAO, MODO_DESCONTO, numeroBR, precoDoCurso, calcularMensalidade, condicaoDoAluno,
  ehBolsaIntegral, lerDesconto, abatimentoDoAluno, resumoAbatimentos, textoAbatimento,
} from '../utils/precoCurso';
import {
  validarContrato, parcelasDaMatricula, valoresDoCadastro, lerCamposMatricula,
} from '../utils/matricula';
import { resolverParametros } from '../config/parametros';

const fd = (obj) => {
  const f = new FormData();
  Object.entries(obj).forEach(([k, v]) => f.set(k, v));
  return f;
};

describe('numeroBR', () => {
  it('lê formatos brasileiros e de input', () => {
    expect(numeroBR('1.234,56')).toBe(1234.56);
    expect(numeroBR('270,00')).toBe(270);
    expect(numeroBR('R$ 270')).toBe(270);
    expect(numeroBR('243.5')).toBe(243.5);
    expect(numeroBR(270)).toBe(270);
    expect(Number.isNaN(numeroBR(''))).toBe(true);
  });
});

describe('precoDoCurso', () => {
  const tabela = { TEENS: 270, KIDS: 0 };
  it('devolve o preço do curso', () => expect(precoDoCurso(tabela, 'TEENS')).toBe(270));
  it('zero, ausente ou sem curso = sem preço', () => {
    expect(precoDoCurso(tabela, 'KIDS')).toBeNull();
    expect(precoDoCurso(tabela, 'BUSINESS')).toBeNull();
    expect(precoDoCurso(tabela, '')).toBeNull();
    expect(precoDoCurso(undefined, 'TEENS')).toBeNull();
  });
});

describe('calcularMensalidade', () => {
  it('preço cheio', () => {
    expect(calcularMensalidade({ valorCurso: '270', condicao: CONDICAO.CHEIO }))
      .toEqual({ fee: 270, valorCheio: 270, descontoPct: 0, bolsaPct: 0, erro: null });
  });
  it('desconto por porcentagem', () => {
    const r = calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.DESCONTO, modoDesconto: MODO_DESCONTO.PCT, descontoPct: '10' });
    expect(r).toMatchObject({ fee: 243, valorCheio: 270, descontoPct: 10, bolsaPct: 0, erro: null });
  });
  it('desconto pelo valor final combinado: sistema acha a porcentagem', () => {
    const r = calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.DESCONTO, modoDesconto: MODO_DESCONTO.VALOR, valorFinal: '239' });
    expect(r.fee).toBe(239);
    expect(r.descontoPct).toBe(11.48);
  });
  it('valor final maior que o curso ou vazio é erro', () => {
    expect(calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.DESCONTO, modoDesconto: MODO_DESCONTO.VALOR, valorFinal: 300 }).erro).toMatch(/maior/);
    expect(calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.DESCONTO, modoDesconto: MODO_DESCONTO.VALOR, valorFinal: '' }).erro).toBeTruthy();
  });
  it('desconto de 100% manda usar bolsa', () => {
    expect(calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.DESCONTO, descontoPct: 100 }).erro).toMatch(/bolsista/);
  });
  it('bolsa 50% e integral', () => {
    expect(calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.BOLSA, bolsaPct: 50 }))
      .toMatchObject({ fee: 135, bolsaPct: 50, descontoPct: 0, erro: null });
    expect(calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.BOLSA, bolsaPct: 100 }))
      .toMatchObject({ fee: 0, bolsaPct: 100, erro: null });
  });
  it('bolsa e desconto não somam: bolsa ignora o desconto digitado', () => {
    const r = calcularMensalidade({ valorCurso: 270, condicao: CONDICAO.BOLSA, bolsaPct: 50, descontoPct: 10 });
    expect(r).toMatchObject({ fee: 135, descontoPct: 0 });
  });
  it('sem valor do curso é erro', () => {
    expect(calcularMensalidade({ valorCurso: '', condicao: CONDICAO.CHEIO }).erro).toMatch(/valor do curso/);
  });
});

describe('condicaoDoAluno / ehBolsaIntegral', () => {
  it('lê a condição do cadastro', () => {
    expect(condicaoDoAluno({ bolsaPct: 50 })).toBe(CONDICAO.BOLSA);
    expect(condicaoDoAluno({ descontoPct: 10 })).toBe(CONDICAO.DESCONTO);
    expect(condicaoDoAluno({ fee: 270 })).toBe(CONDICAO.CHEIO);
  });
  it('bolsa integral só com 100%', () => {
    expect(ehBolsaIntegral({ bolsaPct: 100 })).toBe(true);
    expect(ehBolsaIntegral({ bolsaPct: 50 })).toBe(false);
  });
});

describe('lerDesconto', () => {
  it('lê % e motivo; sem desconto limpa o motivo', () => {
    expect(lerDesconto(fd({ descontoPct: '10', descontoMotivo: ' parceria ' }))).toEqual({ descontoPct: 10, descontoMotivo: 'parceria' });
    expect(lerDesconto(fd({ descontoPct: '0', descontoMotivo: 'x' }))).toEqual({ descontoPct: 0, descontoMotivo: '' });
    expect(lerDesconto(fd({}))).toEqual({});
  });
});

describe('abatimentos (ficha e relatório)', () => {
  const comDesconto = { valorCheio: 270, fee: 243, descontoPct: 10, descontoMotivo: 'parceria' };
  const bolsista = { valorCheio: 270, fee: 0, bolsaPct: 100 };
  it('abatimento de cada aluno', () => {
    expect(abatimentoDoAluno(comDesconto)).toMatchObject({ tipo: 'desconto', pct: 10, valor: 27 });
    expect(abatimentoDoAluno(bolsista)).toMatchObject({ tipo: 'bolsa', pct: 100, valor: 270 });
    expect(abatimentoDoAluno({ valorCheio: 270, fee: 270 })).toBeNull();
    expect(abatimentoDoAluno({ fee: 200, descontoPct: 10 })).toBeNull(); // sem valor do curso
  });
  it('soma por tipo', () => {
    expect(resumoAbatimentos([comDesconto, bolsista, { fee: 270 }])).toEqual({
      desconto: { alunos: 1, valor: 27 }, bolsa: { alunos: 1, valor: 270 }, total: 297,
    });
  });
  it('texto da ficha', () => {
    expect(textoAbatimento(comDesconto)).toMatch(/desconto 10% \(parceria\)/);
    expect(textoAbatimento(bolsista)).toMatch(/bolsa 100%/);
    expect(textoAbatimento({ fee: 270 })).toBeNull();
  });
});

describe('matrícula com bolsa integral', () => {
  const ok = { fee: 0, dueDate: '2027-02-10', installments: 12 };
  it('aceita mensalidade zero só com bolsa de 100%', () => {
    expect(validarContrato({ ...ok, bolsaPct: 100 })).toBeNull();
    expect(validarContrato({ ...ok, bolsaPct: 50 })).toMatch(/mensalidade/);
    expect(validarContrato({ ...ok, fee: '', bolsaPct: 100 })).toMatch(/mensalidade/);
  });
  it('bolsa integral não gera parcela', () => {
    const base = { studentId: 's1', studentName: 'A', installmentDates: ['2027-02-10', '2027-03-10'] };
    expect(parcelasDaMatricula({ ...base, fee: 0 })).toEqual([]);
    expect(parcelasDaMatricula({ ...base, fee: 135 })).toHaveLength(2);
  });
  it('lê e grava valor do curso, desconto e bolsa', () => {
    const c = lerCamposMatricula(fd({ fee: '0', valorCheio: '270', descontoPct: '0', descontoMotivo: '', bolsaPct: '100' }));
    expect(c).toMatchObject({ fee: 0, valorCheio: 270, descontoPct: 0, bolsaPct: 100 });
    expect(valoresDoCadastro(c)).toEqual({ valorCheio: 270, descontoPct: 0, descontoMotivo: '', bolsaPct: 100 });
    expect(valoresDoCadastro({ fee: 200 })).toEqual({});
  });
  it('mensalidade vazia continua vazia (não vira zero)', () => {
    expect(lerCamposMatricula(fd({ fee: '' })).fee).toBe('');
  });
});

describe('resolverParametros — preço por curso', () => {
  it('guarda preços válidos e zero como "sem preço"', () => {
    const p = resolverParametros({ precoPorCurso: { TEENS: '270', KIDS: 0, VIP: -1, X: 'abc' } });
    expect(p.precoPorCurso).toEqual({ TEENS: 270, KIDS: 0 });
    expect(resolverParametros(null).precoPorCurso).toEqual({});
  });
});
