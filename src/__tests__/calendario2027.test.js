import { ITENS_2027, CALENDARIO_2027, montarDocumentoCalendario, itensDoCalendario, diaDeAula } from '../utils/calendario2027';
import { calcularPrevisaoAulas, gerarFeriadosNacionais } from '../utils/calendarioLetivo';

const diaSemana = (s) => new Date(`${s}T12:00:00`).getDay();

describe('calendário letivo 2027', () => {
  test('tem as 35 datas da prévia aprovada, sem fim antes do início', () => {
    expect(ITENS_2027).toHaveLength(35);
    ITENS_2027.forEach((i) => {
      expect(i.inicio <= i.fim).toBe(true);
      expect(i.inicio.startsWith('2027-')).toBe(true);
    });
  });

  test('feriados nacionais da lista batem com os calculados', () => {
    const calculados = new Set(gerarFeriadosNacionais(2027).map((f) => f.data));
    const daLista = ITENS_2027.filter((i) => i.tipo === 'feriado' && i.inicio !== '2027-05-22').map((i) => i.inicio);
    daLista.forEach((d) => expect(calculados.has(d)).toBe(true));
  });

  test('datas-chave caem no dia da semana certo', () => {
    expect(diaSemana('2027-01-11')).toBe(1); // início Adults, segunda
    expect(diaSemana('2027-01-30')).toBe(6); // início Kids e Teens, sábado (decisão de 30/12)
    expect(diaSemana('2027-03-26')).toBe(5); // Sexta-feira Santa
    expect(diaSemana('2027-05-27')).toBe(4); // Corpus Christi
    expect(diaSemana('2027-12-18')).toBe(6); // encerramento
  });

  test('recesso (lido pelo LMS) só tem o que vale para todos, sem feriado nacional', () => {
    const nomes = CALENDARIO_2027.recesso.map((r) => `${r.inicio}|${r.fim}`);
    expect(nomes).toEqual([
      '2027-01-01|2027-01-10',
      '2027-02-06|2027-02-12',
      '2027-03-27|2027-03-27',
      '2027-05-22|2027-05-22',
      '2027-07-19|2027-08-01',
      '2027-09-06|2027-09-06',
      '2027-10-11|2027-10-15',
      '2027-12-19|2027-12-31',
    ]);
    expect(CALENDARIO_2027.recessoSegmento).toEqual([
      { inicio: '2027-01-11', fim: '2027-01-29', nome: 'Férias escolares · Kids e Teens', segmento: 'kids' },
      { inicio: '2027-03-25', fim: '2027-03-25', nome: 'Semana Santa: início do recesso Kids e Teens', segmento: 'kids' },
    ]);
    expect(CALENDARIO_2027.semanasProva).toHaveLength(6);
    expect(CALENDARIO_2027.recuperacao).toEqual([{ inicio: '2027-12-13', fim: '2027-12-18', nome: 'Recuperação, reposições e fechamento' }]);
    expect(CALENDARIO_2027.eventos).toHaveLength(7);
    expect(CALENDARIO_2027.inicioAno).toBe('2027-01-11');
    expect(CALENDARIO_2027.fimAno).toBe('2027-12-18');
  });

  test('previsão de aulas não conta recesso, feriado nem recuperação', () => {
    // Turma de sábado, a partir de 01/12: sábados 04 e 11 contam; 18 é recuperação.
    const prev = calcularPrevisaoAulas([{ dia: 'sábado', horario: '09:00', horarioFim: '10:30' }], CALENDARIO_2027, '2027-12-01');
    expect(prev.aulas).toBe(2);
    expect(prev.horas).toBe(3);
  });

  test('dias com aula por segmento, como na prévia', () => {
    const itens = itensDoCalendario(CALENDARIO_2027, 2027);
    const conta = (mes, seg) => {
      let n = 0;
      for (let d = 1; d <= new Date(2027, mes + 1, 0).getDate(); d++) {
        if (diaDeAula(itens, CALENDARIO_2027, `2027-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, seg)) n++;
      }
      return n;
    };
    // Mesma contagem da prévia aprovada (Kids e Teens / Adults, mês a mês).
    const prevista = [[1, 18], [18, 18], [24, 25], [25, 25], [23, 23], [26, 26], [15, 15], [26, 26], [24, 24], [21, 21], [23, 23], [10, 10]];
    prevista.forEach((par, m) => expect([conta(m, 'kids'), conta(m, 'adults')]).toEqual(par));
  });

  test('ano antigo sem itens vira lista a partir dos campos antigos', () => {
    const doc = montarDocumentoCalendario(2026, [], { inicioAno: '2026-02-02', fimAno: '2026-12-18' });
    const antigo = { ...doc, itens: undefined, recesso: [{ inicio: '2026-07-18', fim: '2026-07-31', nome: 'Férias Escolares' }] };
    const itens = itensDoCalendario(antigo, 2026);
    expect(itens.find((i) => i.inicio === '2026-07-18').tipo).toBe('ferias');
    expect(itens.some((i) => i.tipo === 'feriado' && i.inicio === '2026-12-25')).toBe(true);
  });
});
