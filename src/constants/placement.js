// Placement test Kids (teste adaptativo de nivelamento).
// O teste em si é um HTML estático em public/placement/kids-test.html, gerado
// a partir do projeto MATERIAIS (placement/kids/build.py). A página pública
// /placement/kids o abre num iframe e grava o resultado aqui no Firestore.

export const PLACEMENT_COLLECTION = 'placement-tests';
export const PLACEMENT_PUBLIC_PATH = '/placement/kids';

// Mesma ordem das faixas do teste (BANDS no HTML). Cores = régua de níveis da
// SpeakUp; o Pre-A1 (Fly High) usa o laranja da marca, a pedido do Ruan.
export const PLACEMENT_BANDS = [
  { book: 'Fly High 1', cefr: 'Pre-A1 (iniciante)', bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Fly High 2', cefr: 'Pre-A1', bg: 'var(--su-orange)', fg: 'var(--gr-white)', nivelLead: 'Iniciante' },
  { book: 'Wider World Starter', cefr: 'A1', bg: 'var(--su-blue)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Wider World 1', cefr: 'A1+ / A2', bg: 'var(--su-blue-700)', fg: 'var(--gr-white)', nivelLead: 'Básico' },
  { book: 'Acima do Wider World 1', cefr: 'A2+', bg: 'var(--su-blue-100)', fg: 'var(--su-blue-700)', nivelLead: 'Intermediário' },
];

export const PLACEMENT_SKILLS = { L: 'Listening', G: 'Grammar', V: 'Vocabulary', R: 'Reading' };

/** Só os dígitos do telefone, com 55 na frente para o wa.me. */
export const whatsappDigits = (phone = '') => {
  const d = String(phone).replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('55') && d.length > 11 ? d : `55${d}`;
};
