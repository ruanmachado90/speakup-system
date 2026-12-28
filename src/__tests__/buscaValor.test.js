import { valorDaBusca, mesmoValor } from '../utils/buscaValor';

describe('valorDaBusca', () => {
  test.each([
    ['320', 320], ['320,00', 320], ['R$ 320', 320], ['r$320,50', 320.5],
    ['1.200', 1200], ['1.200,50', 1200.5], ['320.5', 320.5], [' 450 ', 450],
  ])('%s → %s', (termo, esperado) => expect(valorDaBusca(termo)).toBe(esperado));

  test.each(['Maria', 'ana 320', '', '   ', null, 'R$', '3,2,0'])('%s → null', (termo) =>
    expect(valorDaBusca(termo)).toBeNull());
});

describe('mesmoValor', () => {
  test('compara em centavos', () => {
    expect(mesmoValor('320', 320)).toBe(true);
    expect(mesmoValor(320.1, 320.10)).toBe(true);
    expect(mesmoValor(320, 320.5)).toBe(false);
  });
});
