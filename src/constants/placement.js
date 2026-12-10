// Placement tests (testes de nivelamento públicos).
// Cada teste é um HTML estático em public/placement/ que a página pública
// /placement/<teste> abre num iframe; o resultado volta por postMessage e é
// gravado aqui no Firestore (coleção placement-tests), com o contato do aluno.
//   kids   → public/placement/kids-test.html (gerado no projeto MATERIAIS, placement/kids/build.py)
//   adults → public/placement/app.html?t=adults (motor app.js + banco tests/adults.js)
//   teens  → mesmo motor: basta criar tests/teens.js e incluir o teste abaixo.

export const PLACEMENT_COLLECTION = 'placement-tests';

// Faixas (mesma ordem de BANDS/bands no HTML de cada teste). Cores = régua de
// níveis da SpeakUp; o Pre-A1 (Kids 1–2) usa o laranja da marca, a pedido do Ruan.
// `turmas` = quais turmas em andamento servem para a faixa (ver utils/placementTurmas.js):
// grupo do curso (kids/teens/adulto) + book e/ou nível CEFR da turma.
const BANDS_KIDS = [
  { book: 'Kids 1', cefr: 'Pre-A1 (iniciante)', turmas: { grupo: 'kids', books: [1] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Kids 2', cefr: 'Pre-A1', turmas: { grupo: 'kids', books: [2] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Teens 1', cefr: 'A1', turmas: { grupo: 'teens', books: [1], niveis: ['A1'] }, bg: 'var(--su-blue)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Teens 2', cefr: 'A1+ / A2', turmas: { grupo: 'teens', books: [2], niveis: ['A2'] }, bg: 'var(--su-blue-700)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Acima do Teens 2', cefr: 'A2+', turmas: { grupo: 'teens', niveis: ['A2+'] }, bg: 'var(--su-blue-100)', fg: 'var(--su-blue-700)', nivelLead: 'Intermediário' },
];
const BANDS_ADULTS = [
  { book: 'General English Book 1', cefr: 'A1', turmas: { grupo: 'adulto', niveis: ['A1'] }, bg: 'var(--su-blue)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'General English Book 2', cefr: 'A2', turmas: { grupo: 'adulto', niveis: ['A2'] }, bg: 'var(--su-blue-700)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'General English Book 3', cefr: 'A2+', turmas: { grupo: 'adulto', niveis: ['A2+'] }, bg: 'var(--su-blue-100)', fg: 'var(--su-blue-700)', nivelLead: 'Básico' },
  { book: 'General English Book 4', cefr: 'B1', turmas: { grupo: 'adulto', niveis: ['B1'] }, bg: 'var(--su-yellow)', fg: 'var(--ink)', nivelLead: 'Intermediário' },
  // v1 (até 10/12/2026) parava aqui: o índice 4 era "Acima do Book 4" (notaV1).
  { book: 'Final do Book 4 ou Book 5', cefr: 'B1+', turmas: { grupo: 'adulto', niveis: ['B1+', 'B1', 'B2'] }, bg: 'var(--su-yellow-100)', fg: 'var(--ink)', nivelLead: 'Intermediário',
    notaV1: 'O teste vai só até o B1. Marcar uma conversa (speaking) para decidir entre o Book 5 (B2) e acima.' },
  { book: 'General English Book 5', cefr: 'B2', turmas: { grupo: 'adulto', niveis: ['B2', 'B2+'] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Avançado' },
  { book: 'C1 Advanced', cefr: 'C1', turmas: { grupo: 'adulto', niveis: ['C1', 'C2'] }, bg: 'var(--su-pink)', fg: 'var(--gr-white)', nivelLead: 'Avançado',
    notaTeto: 'Acertou mais de 90% da última etapa: o nível pode ser C1 ou acima. Confirmar em conversa (speaking) antes de indicar a turma.' },
];

export const PLACEMENT_TESTS = {
  kids: {
    id: 'kids', nome: 'Kids', src: '/placement/kids-test.html', interest: 'Kids', bands: BANDS_KIDS,
    titulo: 'SpeakUp Kids · Placement Test', comResponsavel: true,
    resumo: 'Teste adaptativo de 40 questões com figuras e áudio (Kids 1 → Teens 2). O responsável informa nome e WhatsApp.',
    msg: 'Olá! Este é o teste de nivelamento de inglês da SpeakUp para crianças. Leva uns 15 minutos, tem figuras e áudio (use fone ou caixa de som):',
  },
  adults: {
    id: 'adults', nome: 'Adults', src: '/placement/app.html?t=adults', interest: 'Adults', bands: BANDS_ADULTS,
    titulo: 'SpeakUp · Placement Test', comResponsavel: false,
    resumo: 'Teste por etapas (12 a 30 questões: Grammar, Vocabulary, Listening, Reading), do A1 ao C1. Quem acerta 60% abre a etapa seguinte. O aluno informa nome e WhatsApp.',
    msg: 'Olá! Este é o teste de nivelamento de inglês da SpeakUp. Leva de 10 a 30 minutos, conforme o seu nível, e tem áudio (use fone de ouvido). No fim você já vê o seu nível:',
  },
};

export const PLACEMENT_TEST_IDS = Object.keys(PLACEMENT_TESTS);
export const placementPath = (id) => `/placement/${id}`;
export const testeDo = (r) => PLACEMENT_TESTS[r?.test] || PLACEMENT_TESTS.kids;
/** Nome do aluno: Adults/Teens gravam studentName; o Kids grava childName. */
export const nomeAluno = (r) => r?.studentName || r?.childName || '';

/** Teste por etapas (Adults v2+): tem etapa, confiança calculada e acertos por nível. */
export const porEtapas = (r) => (r?.version || 1) >= 2 && Number.isInteger(r?.stage);

/** Confiança em %: v2 = probabilidade calculada pelo teste; v1 e Kids = probabilidade da faixa. */
export const confiancaDe = (r) => (porEtapas(r) && typeof r.confidence === 'number'
  ? r.confidence
  : Math.round((r?.probs?.[r?.bandIndex] || 0) * 100));
/** Resultado firme o bastante para indicar a turma sem conversa. */
export const resultadoFirme = (r) => (porEtapas(r) ? !r.ceiling && confiancaDe(r) >= 60 : confiancaDe(r) >= 70);

export const PLACEMENT_SKILLS = { L: 'Listening', G: 'Grammar', V: 'Vocabulary', R: 'Reading' };

/** Só os dígitos do telefone, com 55 na frente para o wa.me. */
export const whatsappDigits = (phone = '') => {
  const d = String(phone).replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('55') && d.length > 11 ? d : `55${d}`;
};
