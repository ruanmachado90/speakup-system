import { CURSOS_COM_COMPLEMENTO } from '../constants/turmasConfig';

export const normalizarString = (str = '') => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export const normalizarDias = (diasStr = '') => {
  if (!diasStr) return '';

  const mapa = {
    'segunda-feira': 'Segunda',
    'segunda': 'Segunda',
    'seg': 'Segunda',
    'terca-feira': 'Terça',
    'terca': 'Terça',
    'ter': 'Terça',
    'quarta-feira': 'Quarta',
    'quarta': 'Quarta',
    'qua': 'Quarta',
    'quinta-feira': 'Quinta',
    'quinta': 'Quinta',
    'qui': 'Quinta',
    'sexta-feira': 'Sexta',
    'sexta': 'Sexta',
    'sex': 'Sexta',
    'sabado': 'Sábado',
    'sabado-feira': 'Sábado',
    'sab': 'Sábado'
  };

  return diasStr
    .split(',')
    .map((d) => {
      const norm = normalizarString(d);
      return mapa[norm] || d.trim();
    })
    .filter(Boolean)
    .join(', ');
};

export const contarDiasAula = (dias = '') => {
  if (!dias) return 0;
  return dias
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean).length;
};

export const calcularHorasAula = (horario = '') => {
  try {
    const [inicio, fim] = horario.split('-').map((h) => h.trim());
    const [horaInicio, minInicio] = inicio.split(':').map(Number);
    const [horaFim, minFim] = fim.split(':').map(Number);

    const minutosInicio = horaInicio * 60 + minInicio;
    const minutosFim = horaFim * 60 + minFim;

    return Math.max(0, (minutosFim - minutosInicio) / 60);
  } catch {
    return 0;
  }
};

// Calcula horas semanais somando a duração de cada dia em turma.horarios
// (dia + horário início + horário fim). Faz fallback pro formato legado
// (horario único x contagem de dias) quando a turma não tem horarios[].
// Evita depender do texto formatado "Seg 09:00 – 10:00 · Qua ..." (usa
// travessão e nome do dia), que calcularHorasAula() não consegue parsear.
export const calcularHorasSemanaisTurma = (turma = {}) => {
  if (Array.isArray(turma.horarios) && turma.horarios.length) {
    return turma.horarios.reduce((total, h) => {
      if (!h?.horario || !h?.horarioFim) return total;
      return total + calcularHorasAula(`${h.horario}-${h.horarioFim}`);
    }, 0);
  }
  return calcularHorasAula(turma.horario) * contarDiasAula(turma.dias);
};

export const buildProfessorSlug = (nome = '') => {
  return normalizarString(nome).replace(/\s+/g, '-');
};

const DIA_CURTO = { Segunda: 'SEG', 'Terça': 'TER', Quarta: 'QUA', Quinta: 'QUI', Sexta: 'SEX', 'Sábado': 'SÁB', Domingo: 'DOM' };

/** "Segunda" → "SEG". Aceita variações ("terca-feira", "sab"). */
export const diaCurto = (dia = '') => {
  const canonico = normalizarDias(dia) || dia;
  return DIA_CURTO[canonico] || String(dia).slice(0, 3).toUpperCase();
};

/** "08:30" fica "08:30"; "8:30" vira "08:30". */
const horaPad = (h = '') => {
  const m = String(h).trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : String(h).trim();
};

/** Primeiros nomes dos alunos para o complemento do nome: "BRENDA", "JÉSSICA E IVAN", "ANA, BIA E +2". */
export const complementoDosAlunos = (alunos = []) => {
  const nomes = alunos
    .map((a) => String(a?.name || a?.nome || '').trim().split(/\s+/)[0])
    .filter(Boolean)
    .map((n) => n.toUpperCase());
  if (nomes.length === 0) return '';
  if (nomes.length === 1) return nomes[0];
  if (nomes.length === 2) return `${nomes[0]} E ${nomes[1]}`;
  return `${nomes[0]}, ${nomes[1]} E +${nomes.length - 2}`;
};

/**
 * Nome padronizado da turma (padrão A, escolhido pelo Ruan em 31/12/2026):
 *   "{CURSO} {BOOK} · {DIAS} {HORA}"         → "TEENS 3 · TER 13:30"
 *   "{CURSO} · {ALUNO/EMPRESA} · {DIAS} {HORA}" → "VIP 1H · BRENDA · QUA 18:00"
 * O professor NÃO entra no nome (aparece embaixo do nome na lista), a não ser
 * para desempatar duas turmas que teriam o mesmo nome (ver nomeTurmaUnico).
 * Devolve '' quando falta curso ou horário.
 */
export const gerarNomeTurma = ({ curso, book, complemento, horarios, horasVip }) => {
  if (!curso || !horarios?.length) return '';
  const usaComplemento = CURSOS_COM_COMPLEMENTO.includes(curso);
  const partes = [];
  if (usaComplemento) {
    partes.push(curso === 'VIP' && horasVip ? `VIP ${horasVip}` : curso);
    const extra = String(complemento || '').trim().toUpperCase();
    if (extra) partes.push(extra);
  } else {
    partes.push(book !== '' && book != null ? `${curso} ${book}` : curso);
  }
  const dias = horarios.map((h) => diaCurto(h.dia)).join('/');
  const hora = horaPad(horarios[0]?.horario || '');
  partes.push(hora ? `${dias} ${hora}` : dias);
  return partes.join(' · ').replace(/\s+/g, ' ').trim();
};

/**
 * Garante que o nome não repete o de outra turma. Se repetir, acrescenta o
 * primeiro nome do professor ("KIDS 1 · SÁB 10:30 · BÁRBARA"); se ainda
 * repetir, uma letra (B, C...).
 */
export const nomeTurmaUnico = (nome, { professor, turmas = [], ignorarId = null } = {}) => {
  if (!nome) return '';
  const usados = new Set(
    turmas
      .filter((t) => t && t.id !== ignorarId)
      .map((t) => normalizarString(t.nome || ''))
  );
  if (!usados.has(normalizarString(nome))) return nome;
  const prof = String(professor || '').trim().split(/\s+/)[0].toUpperCase();
  const comProf = prof ? `${nome} · ${prof}` : nome;
  if (!usados.has(normalizarString(comProf))) return comProf;
  for (const letra of 'BCDEFGH') {
    const tentativa = `${comProf} ${letra}`;
    if (!usados.has(normalizarString(tentativa))) return tentativa;
  }
  return comProf;
};

/** Horas por mês a partir dos horários (semanal x 4, mesma conta do relatório de professores). */
export const horasMensaisDosHorarios = (horarios = []) => {
  const semanal = calcularHorasSemanaisTurma({ horarios });
  return Math.round(semanal * 4 * 2) / 2;
};

// Mantido com o nome antigo para quem já importa daqui; a implementação é a
// única do app (utils/escaparHtml.js). null/undefined agora viram '' (antes
// saía o texto "null" na impressão).
export { escaparHtml as escapeHtml } from './escaparHtml';
