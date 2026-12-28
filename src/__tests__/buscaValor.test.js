import { valorDaBusca, mesmoValor, filtrarPorBusca } from '../utils/buscaValor';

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

describe('filtrarPorBusca', () => {
  const parcelas = [
    { id: 1, nome: 'Ana', valuePlanned: 320 },
    { id: 2, nome: 'Bruno', valuePlanned: '320.00' },
    { id: 3, nome: 'Carla', valuePlanned: 450 },
  ];
  const porNome = (p, t) => p.nome.toLowerCase().includes(t);
  const ids = (lista) => lista.map(p => p.id);

  test('número filtra pelo valor', () => expect(ids(filtrarPorBusca(parcelas, '320', porNome))).toEqual([1, 2]));
  test('R$ 450,00 filtra pelo valor', () => expect(ids(filtrarPorBusca(parcelas, 'R$ 450,00', porNome))).toEqual([3]));
  test('texto busca por nome', () => expect(ids(filtrarPorBusca(parcelas, 'CAR', porNome))).toEqual([3]));
  test('vazio devolve tudo', () => expect(ids(filtrarPorBusca(parcelas, '', porNome))).toEqual([1, 2, 3]));
});
