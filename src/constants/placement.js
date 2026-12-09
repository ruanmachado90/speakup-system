// Placement tests (testes de nivelamento públicos).
// Cada teste é um HTML estático em public/placement/ que a página pública
// /placement/<teste> abre num iframe; o resultado volta por postMessage e é
// gravado aqui no Firestore (coleção placement-tests), com o contato do aluno.
//   kids   → public/placement/kids-test.html (gerado no projeto MATERIAIS, placement/kids/build.py)
//   adults → public/placement/app.html?t=adults (motor app.js + banco tests/adults.js)
//   teens  → mesmo motor: basta criar tests/teens.js e incluir o teste abaixo.

export const PLACEMENT_COLLECTION = 'placement-tests';

// Faixas (mesma ordem de BANDS/bands no HTML de cada teste). Cores = régua de
// níveis da SpeakUp; o Pre-A1 (Fly High) usa o laranja da marca, a pedido do Ruan.
// `turmas` = quais turmas em andamento servem para a faixa (ver utils/placementTurmas.js):
// grupo do curso (kids/teens/adulto) + book e/ou nível CEFR da turma.
const BANDS_KIDS = [
  { book: 'Fly High 1', cefr: 'Pre-A1 (iniciante)', turmas: { grupo: 'kids', books: [1] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Fly High 2', cefr: 'Pre-A1', turmas: { grupo: 'kids', books: [2] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Wider World Starter', cefr: 'A1', turmas: { grupo: 'teens', books: [1], niveis: ['A1'] }, bg: 'var(--su-blue)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Wider World 1', cefr: 'A1+ / A2', turmas: { grupo: 'teens', books: [2], niveis: ['A2'] }, bg: 'var(--su-blue-700)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Acima do Wider World 1', cefr: 'A2+', turmas: { grupo: 'teens', niveis: ['A2+'] }, bg: 'var(--su-blue-100)', fg: 'var(--su-blue-700)', nivelLead: 'Intermediário' },
];
const BANDS_ADULTS = [
  { book: 'General English Book 1', cefr: 'A1', turmas: { grupo: 'adulto', niveis: ['A1'] }, bg: 'var(--su-blue)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'General English Book 2', cefr: 'A2', turmas: { grupo: 'adulto', niveis: ['A2'] }, bg: 'var(--su-blue-700)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'General English Book 3', cefr: 'A2+', turmas: { grupo: 'adulto', niveis: ['A2+'] }, bg: 'var(--su-blue-100)', fg: 'var(--su-blue-700)', nivelLead: 'Básico' },
  { book: 'General English Book 4', cefr: 'B1', turmas: { grupo: 'adulto', niveis: ['B1'] }, bg: 'var(--su-yellow)', fg: 'var(--ink)', nivelLead: 'Intermediário' },
  { book: 'Acima do Book 4', cefr: 'B1+', turmas: { grupo: 'adulto', niveis: ['B1+', 'B2'] }, bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Avançado',
    nota: 'O teste vai só até o B1. Marcar uma conversa (speaking) para decidir entre o Book 5 (B2) e acima.' },
];

export const PLACEMENT_TESTS = {
  kids: {
    id: 'kids', nome: 'Kids', src: '/placement/kids-test.html', interest: 'Kids', bands: BANDS_KIDS,
    titulo: 'SpeakUp Kids · Placement Test', comResponsavel: true,
    resumo: 'Teste adaptativo de 40 questões com figuras e áudio (Fly High 1 → Wider World 1). O responsável informa nome e WhatsApp.',
    msg: 'Olá! Este é o teste de nivelamento de inglês da SpeakUp para crianças. Leva uns 15 minutos, tem figuras e áudio (use fone ou caixa de som):',
  },
  adults: {
    id: 'adults', nome: 'Adults', src: '/placement/app.html?t=adults', interest: 'Adults', bands: BANDS_ADULTS,
    titulo: 'SpeakUp · Placement Test', comResponsavel: false,
    resumo: 'Teste adaptativo de ~34 questões (Grammar, Vocabulary, Listening, Reading), do Book 1 (A1) ao Book 4 (B1). O aluno informa nome e WhatsApp.',
    msg: 'Olá! Este é o teste de nivelamento de inglês da SpeakUp. Leva uns 20 minutos e tem áudio (use fone de ouvido). No fim você já vê o seu nível:',
  },
};

export const PLACEMENT_TEST_IDS = Object.keys(PLACEMENT_TESTS);
export const placementPath = (id) => `/placement/${id}`;
export const testeDo = (r) => PLACEMENT_TESTS[r?.test] || PLACEMENT_TESTS.kids;
/** Nome do aluno: Adults/Teens gravam studentName; o Kids grava childName. */
export const nomeAluno = (r) => r?.studentName || r?.childName || '';

export const PLACEMENT_SKILLS = { L: 'Listening', G: 'Grammar', V: 'Vocabulary', R: 'Reading' };

/** Só os dígitos do telefone, com 55 na frente para o wa.me. */
export const whatsappDigits = (phone = '') => {
  const d = String(phone).replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('55') && d.length > 11 ? d : `55${d}`;
};
