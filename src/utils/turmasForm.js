// Funções puras do cadastro de turmas (validação do modal e formatação dos
// horários), tiradas de pages/Turmas.jsx para o arquivo não crescer.
import { NIVEIS, CURSOS_COM_COMPLEMENTO } from '../constants/turmasConfig';
import { normalizarString } from './turmas';

// ctx.nomeFinal: nome que vai ser gravado (gerado no padrão, ou o antigo de uma
// turma sem curso). ctx.complemento: aluno/empresa efetivo (digitado ou dos alunos).
// ctx.turmaAntigaSemCurso: edição de turma antiga que ainda não tem curso.
export function validateForm(form, nomesProfessores, ctx) {
  const errors = {};
  const c = ctx || {};
  if (!form.curso && !c.turmaAntigaSemCurso) errors.curso = 'Selecione o curso';
  else if (form.curso && CURSOS_COM_COMPLEMENTO.includes(form.curso) && !c.complemento) errors.complemento = 'Informe o aluno ou a empresa (ou adicione os alunos)';
  if (form.curso === 'VIP' && !form.horasVip) errors.horasVip = 'Escolha as horas por semana';
  if (!c.nomeFinal || c.nomeFinal.trim().length < 3) errors.nome = 'Não foi possível montar o nome da turma';
  else if (c.nomeFinal.length > 60) errors.nome = 'Nome muito longo (máx. 60 caracteres): encurte o aluno/empresa';
  if (!form.nivel) errors.nivel = 'Selecione um nível';
  else if (!NIVEIS.includes(form.nivel)) errors.nivel = 'Nível inválido';
  if (!form.professor) errors.professor = 'Selecione um professor';
  else if (!nomesProfessores.includes(form.professor)) errors.professor = 'Professor inválido';
  if (!form.horarios?.length) errors.horarios = 'Selecione ao menos um dia com horário';
  else if (form.horarios.some(function(h) { return !h.horario; })) errors.horarios = 'Informe o horário de cada dia selecionado';
  else if (form.horarios.some(function(h) { return !h.horarioFim; })) errors.horarios = 'Informe o término de cada dia (sem ele a turma conta 0 hora)';
  const max = parseInt(form.maxAlunos, 10);
  if (!(max >= 1 && max <= 30)) errors.maxAlunos = 'Máximo de alunos deve ser entre 1 e 30';
  return errors;
}

// Converte array de horarios para string legível para exibição
export function formatarHorarios(horarios) {
  if (!horarios?.length) return '';
  const fmt = (h) => h.dia + ' ' + h.horario + (h.horarioFim ? ' – ' + h.horarioFim : '');
  if (horarios.length === 1) return fmt(horarios[0]);
  return horarios.map(function(h) {
    return h.dia.slice(0, 3) + ' ' + h.horario + (h.horarioFim ? '–' + h.horarioFim : '');
  }).join(' · ');
}

// Extrai string de dias a partir do array de horarios (para funções legadas)
export function extrairDias(horarios) {
  if (!horarios?.length) return '';
  return horarios.map(function(h) { return h.dia; }).join(', ');
}

const DIA_NUM_MAP = {
  domingo: 0,
  segunda: 1, 'segunda-feira': 1,
  terca: 2, 'terça': 2, 'terca-feira': 2, 'terça-feira': 2,
  quarta: 3, 'quarta-feira': 3,
  quinta: 4, 'quinta-feira': 4,
  sexta: 5, 'sexta-feira': 5,
  sabado: 6, 'sábado': 6,
};

export function gerarDiasAulaMes(turma, mes, ano) {
  if (!turma.dias) return [];
  const nums = turma.dias.split(',').map(function(d) { return DIA_NUM_MAP[normalizarString(d)]; }).filter(function(n) { return n !== undefined; });
  const dias = [];
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  for (let d = 1; d <= ultimo; d++) {
    if (nums.includes(new Date(ano, mes, d).getDay())) dias.push(d);
  }
  return dias;
}
