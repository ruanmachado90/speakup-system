// Etapa 1 do plano de segurança (A2): nomes vindos do formulário público
// /registro entravam crus no HTML das janelas de impressão, que têm a mesma
// origem do app. Aqui o HTML gerado com um nome malicioso não pode trazer a tag.

// boletim.js importa useNotas, que importa o SDK do Firebase no topo.
jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({}));

import { escaparHtml, textoParaScript } from '../utils/escaparHtml';
import { escapeHtml } from '../utils/turmas';
import { htmlRelatorioMatriculas, htmlRelatorioCancelamentos } from '../utils/relatoriosDashboard';
import { buildBoletimLoteHTML } from '../utils/boletim';
import { buildBoletimHTML } from '../utils/boletimPagina';
import { printFicha } from '../utils/print';
import { printPayments } from '../utils/export';

const MALICIOSO = '<img src=x onerror=alert(1)>';

const semTag = (html) => {
  expect(html).toContain('&lt;img');
  expect(html).not.toContain('<img src=x');
};

describe('escaparHtml', () => {
  it('troca & < > " \' pelas entidades', () => {
    expect(escaparHtml(`<a href="x">Tom & 'Jerry'</a>`))
      .toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; &#039;Jerry&#039;&lt;/a&gt;');
  });

  it('null/undefined viram vazio; números e acentos passam', () => {
    expect(escaparHtml(null)).toBe('');
    expect(escaparHtml(undefined)).toBe('');
    expect(escaparHtml(0)).toBe('0');
    expect(escaparHtml('João & Maria')).toBe('João &amp; Maria');
  });

  it('turmas.escapeHtml é a mesma função', () => {
    expect(escapeHtml).toBe(escaparHtml);
  });
});

describe('textoParaScript', () => {
  it('gera string JS que não fecha o <script> nem quebra as aspas', () => {
    const s = textoParaScript(`x';alert(1);'</script><script>alert(2)//`);
    expect(s).not.toContain('</script>');
    expect(s.startsWith('"') && s.endsWith('"')).toBe(true);
    // Avaliado como JS, devolve o texto original
    expect(JSON.parse(s.replace(/\\u003c/g, '<'))).toBe(`x';alert(1);'</script><script>alert(2)//`);
  });
});

describe('relatórios do Dashboard', () => {
  const aluno = {
    name: MALICIOSO, responsibleName: MALICIOSO, course: MALICIOSO, teacher: MALICIOSO,
    responsiblePhone: MALICIOSO, fee: 200, matriculaDate: '2026-11-01', cancelDate: '2026-11-10',
  };

  it('matrículas', () => {
    const html = htmlRelatorioMatriculas({ students: [aluno], dashboardRange: 'month' });
    semTag(html);
    expect(html).toContain('Relatório de Novas Matrículas - Mês Atual');
  });

  it('cancelamentos (inclusive o nome do professor)', () => {
    const html = htmlRelatorioCancelamentos({ students: [aluno], dashboardRange: 'year', nomeProfessor: () => MALICIOSO });
    semTag(html);
    expect(html).toContain('Relatório de Cancelamentos - Ano Atual');
  });

  it('nome com acento e & aparece certo', () => {
    const html = htmlRelatorioMatriculas({ students: [{ ...aluno, name: 'João & Maria' }] });
    expect(html).toContain('<strong>João &amp; Maria</strong>');
  });
});

describe('boletim', () => {
  const notas = [
    [{ nota: 40 }, { nota: 25 }, { nota: 18 }],
    [{ nota: 45 }, { nota: 27 }, { nota: 19 }],
  ];
  const params = {
    student: { name: MALICIOSO, teacher: MALICIOSO },
    turmaInfo: { nome: MALICIOSO, nivel: MALICIOSO },
    notas, total1: 83, total2: 91, totalFinal: 87, anoAtual: 2026,
  };

  it('individual', () => semTag(buildBoletimHTML(params)));
  it('em lote', () => semTag(buildBoletimLoteHTML([params], MALICIOSO)));
});

describe('janelas de impressão (print.js e export.js)', () => {
  let escrito;
  beforeEach(() => {
    escrito = '';
    jest.useFakeTimers();
    jest.spyOn(window, 'open').mockImplementation(() => ({
      document: { write: (h) => { escrito += h; }, close: () => {} },
      print: () => {}, focus: () => {}, close: () => {},
    }));
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('ficha do aluno', () => {
    printFicha({ id: 'a1', name: MALICIOSO, cpf: MALICIOSO, contact: MALICIOSO, course: MALICIOSO, teacher: MALICIOSO, fee: 100 },
      [{ studentId: 'a1', installmentNum: 1, year: 2026, month: 1, status: MALICIOSO, valuePlanned: 100, dueDate: '2026-01-10' }]);
    semTag(escrito);
  });

  it('relatório de pagamentos', () => {
    printPayments(
      [{ studentId: 'a1', status: 'Pago', valuePlanned: 100, valuePaid: 100, paymentMethod: MALICIOSO, bank: MALICIOSO, dueDate: '2026-01-10' }],
      [{ id: 'a1', name: MALICIOSO, responsibleName: MALICIOSO, cpf: MALICIOSO }],
      MALICIOSO,
    );
    semTag(escrito);
  });
});
