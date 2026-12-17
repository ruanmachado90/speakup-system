import { buildBoletimHTML, mensagemBoletimWhatsApp, nomeArquivoBoletim } from '../utils/boletimPagina';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({}));

const notasVazias = [
  [{ nota: 40 }, { nota: 25 }, { nota: 18 }],
  [{ nota: 45 }, { nota: 27 }, { nota: 19 }],
];

const base = {
  student: { name: 'Maria Clara Souza', teacher: 'Ana Paula' },
  turmaInfo: { nome: 'Teens 3 — Seg/Qua 14h', nivel: 'A2' },
  notas: notasVazias,
  total1: 83,
  total2: 91,
  totalFinal: 87,
  anoAtual: 2026,
};

describe('mensagemBoletimWhatsApp', () => {
  it('traz nome, ano, turma, professor e resultado em negrito do WhatsApp', () => {
    const m = mensagemBoletimWhatsApp(base);
    expect(m).toContain('boletim de *Maria Clara Souza*');
    expect(m).toContain('ano letivo de 2026');
    expect(m).toContain('*Turma:* Teens 3 — Seg/Qua 14h');
    expect(m).toContain('*Professor(a):* Ana Paula');
    expect(m).toContain('*Resultado final:* 87/100 (conceito B+)');
    expect(m.trim().endsWith('Equipe SpeakUp')).toBe(true);
  });

  it('sem notas lançadas, não inventa resultado', () => {
    const m = mensagemBoletimWhatsApp({ ...base, totalFinal: null });
    expect(m).not.toContain('Resultado final');
  });

  it('sem turma usa o curso do aluno; sem curso nem professor, omite as linhas', () => {
    expect(mensagemBoletimWhatsApp({ ...base, turmaInfo: null, student: { name: 'João', course: 'Kids 2' } }))
      .toContain('*Turma:* Kids 2');
    const m = mensagemBoletimWhatsApp({ ...base, turmaInfo: null, student: { name: 'João' }, totalFinal: null });
    expect(m).not.toContain('*Turma:*');
    expect(m).not.toContain('*Professor(a):*');
    expect(m).not.toMatch(/\n\n\n/);
  });
});

describe('nomeArquivoBoletim', () => {
  it('monta o nome do PDF sem caracteres proibidos no Windows', () => {
    expect(nomeArquivoBoletim({ name: 'Maria Clara Souza' }, 2026)).toBe('Boletim 2026 - Maria Clara Souza.pdf');
    expect(nomeArquivoBoletim({ name: ' Ana/Beatriz:  "Bia" ' }, 2026)).toBe('Boletim 2026 - Ana Beatriz Bia.pdf');
  });
});

describe('buildBoletimHTML (página)', () => {
  it('tem os botões, a mensagem e a moldura do site', () => {
    const html = buildBoletimHTML(base);
    expect(html).toContain('id="btnImprimir"');
    expect(html).toContain('id="btnPdf"');
    expect(html).toContain('id="btnCopiar"');
    expect(html).toContain('<textarea id="msg"');
    expect(html).toContain('radial-gradient(circle,var(--gr-300)');
    expect(html).toContain('Boletim de <span class="marca">Maria</span>');
  });

  it('escapa o nome do aluno no HTML e não deixa o JSON fechar o <script>', () => {
    const html = buildBoletimHTML({ ...base, student: { name: 'Zé <script>alert(1)</script>' } });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('Zé &lt;script&gt;');
    const json = html.match(/<script type="application\/json" id="dados-boletim">([\s\S]*?)<\/script>/)[1];
    expect(JSON.parse(json).arquivo).toBe('Boletim 2026 - Zé script alert(1) script.pdf');
  });
});
