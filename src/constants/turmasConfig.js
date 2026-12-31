export const PROFESSORES = [
  'Ruan Machado',
  'Bárbara Dias',
  'Fernando Machado',
  'Vera Machado',
  'Bruna Amorim'
];

export const NIVEIS = ['A1', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1'];

// Catálogo de cursos/livros didáticos — usado para montar o nome padronizado
// da turma (padrão A: curso + book · dias hora) na hora de salvar.
export const CURSOS = ['KIDS', 'TEENS', 'GENERAL ENGLISH', 'BUSINESS', 'CAMBRIDGE', 'VIP 1', 'VIP 2', 'IN COMPANY', 'CONVERSAÇÃO', 'REFORÇO ESCOLAR'];
export const BOOKS_POR_CURSO = {
  'KIDS': [1, 2, 3, 4],
  'TEENS': [1, 2, 3, 4, 5, 6],
  'GENERAL ENGLISH': [1, 2, 3, 4, 5, 6],
  'BUSINESS': [1, 2, 3, 4, 5, 6],
  'CAMBRIDGE': ['B1 PRELIMINARY', 'B2 FIRST', 'C1 ADVANCED', 'C2 PROFICIENCY'],
  'VIP 1': [1, 2, 3, 4, 5, 6],
  'VIP 2': [1, 2, 3, 4, 5, 6],
  // Cursos sem progressão de book: o nome usa o aluno/empresa no lugar do book.
  'IN COMPANY': [],
  'CONVERSAÇÃO': [],
  // Reforço não tem progressão de "book" — só uma opção fixa (turmas antigas
  // foram gravadas com book 1).
  'REFORÇO ESCOLAR': [1],
};

// Cursos em que o nome da turma leva o aluno (VIP, reforço, conversação) ou a
// empresa (in company) no lugar do book: "VIP 1 · BRENDA · QUA 18:00".
export const CURSOS_COM_COMPLEMENTO = ['VIP 1', 'VIP 2', 'IN COMPANY', 'CONVERSAÇÃO', 'REFORÇO ESCOLAR'];

// Máximo de alunos sugerido ao escolher o curso (a secretaria pode mudar).
export const MAX_ALUNOS_POR_CURSO = { 'VIP 1': 1, 'VIP 2': 1, 'REFORÇO ESCOLAR': 1, 'CONVERSAÇÃO': 1 };

// Nível CEFR correspondente a cada book — usado pra preencher o campo Nível
// automaticamente. KIDS não tem correspondência CEFR definida, então fica de
// fora (o campo continua manual pra esse curso).
export const NIVEL_POR_CURSO_BOOK = {
  'TEENS':           { 1: 'A1', 2: 'A2', 3: 'A2+', 4: 'B1', 5: 'B1+', 6: 'B2' },
  'GENERAL ENGLISH': { 1: 'A1', 2: 'A2', 3: 'A2+', 4: 'B1', 5: 'B2',  6: 'C1' },
  'BUSINESS':        { 1: 'A1', 2: 'A2', 3: 'A2+', 4: 'B1', 5: 'B1+', 6: 'B2' },
};

export const DIAS_DISPONIVEIS = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado'
];

export const DEFAULT_MAX_ALUNOS = 15;
export const DEFAULT_TOTAL_AULAS = 40;
