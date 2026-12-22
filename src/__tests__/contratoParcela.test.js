import { filtrarPorContrato, seloDoContrato, ehDaRenovacao } from '../utils/contratoParcela';

const nova = { id: 'abc_01', origem: 'renovacao', anoLetivo: 2027, valuePlanned: 206.51 };
const antiga = { id: 'p-1', valuePlanned: 200 };
const avulsa = { id: 'p-2', valuePlanned: 50, origem: 'avulsa' };

describe('contrato da parcela', () => {
  it('separa renovação de contrato anterior', () => {
    const todas = [nova, antiga, avulsa];
    expect(filtrarPorContrato(todas, 'todos')).toEqual(todas);
    expect(filtrarPorContrato(todas, 'renovacao')).toEqual([nova]);
    expect(filtrarPorContrato(todas, 'anterior')).toEqual([antiga, avulsa]);
    expect(filtrarPorContrato(todas)).toEqual(todas);
  });

  it('selo só nas parcelas da renovação', () => {
    expect(seloDoContrato(nova)).toBe('Renovação 2027');
    expect(seloDoContrato(antiga)).toBeNull();
    expect(ehDaRenovacao(null)).toBe(false);
  });
});
