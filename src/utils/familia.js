/**
 * Família = irmãos com o MESMO responsável financeiro (decisões do Ruan em
 * 23/12/2026). Cada aluno continua com o seu cadastro e as suas
 * parcelas; o vínculo é o campo `familiaId`, igual em todos os irmãos.
 *
 * Etapa 1: vincular (com sugestões), matricular irmão já preenchido e manter os
 * dados do responsável iguais entre os irmãos. Etapa 2 (janeiro): uma cobrança
 * por família e vencimento.
 *
 * Puro: quem grava é handlersFamilia.js.
 */
import { soDigitos, proximaDataParaDia, paraISODia } from './matricula';
import { parcelaEmAberto } from './mensalidade';

/** Dados do responsável que valem para a família inteira. */
export const CAMPOS_RESPONSAVEL = ['responsibleName', 'responsibleCpf', 'responsibleContact', 'responsibleEmail', 'cep', 'address'];

const normalizar = (s) => String(s || '').normalize('NFD').replace(/\p{Mn}/gu, '').toUpperCase().replace(/\s+/g, ' ').trim();
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function novoFamiliaId(bytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))) {
  return `fam_${Array.from(bytes(12), (b) => ALFABETO[b % ALFABETO.length]).join('')}`;
}

const ativo = (s) => s && s.status !== 'cancelado';

/** Irmãos já vinculados (mesmo familiaId), sem o próprio aluno. */
export function irmaosVinculados(aluno, students = []) {
  if (!aluno?.familiaId) return [];
  return students.filter((s) => s.id !== aluno.id && s.familiaId === aluno.familiaId);
}

/**
 * Por que A e B parecem irmãos (mesmo responsável)? Só olha quem TEM
 * responsável: dois adultos com o mesmo telefone (casal) não viram irmãos.
 * Devolve o motivo ou null.
 */
export function motivoIrmao(a, b) {
  const temResp = (s) => normalizar(s?.responsibleName) || soDigitos(s?.responsibleCpf).length === 11;
  if (!temResp(a) || !temResp(b)) return null;
  const cpfA = soDigitos(a.responsibleCpf);
  if (cpfA.length === 11 && cpfA === soDigitos(b.responsibleCpf)) return 'mesmo CPF do responsável';
  const telA = soDigitos(a.responsibleContact);
  const telB = soDigitos(b.responsibleContact);
  if (telA.length >= 10 && telB.length >= 10 && telA.slice(-8) === telB.slice(-8)) return 'mesmo telefone do responsável';
  const nomeA = normalizar(a.responsibleName);
  if (nomeA.split(' ').length >= 2 && nomeA === normalizar(b.responsibleName)) return 'mesmo nome do responsável';
  return null;
}

/** Prováveis irmãos ainda não vinculados (alunos ativos). [{ aluno, motivo }] */
export function sugestoesDeIrmaos(aluno, students = []) {
  if (!aluno) return [];
  return students
    .filter((s) => s.id !== aluno.id && ativo(s) && !(aluno.familiaId && s.familiaId === aluno.familiaId))
    .map((s) => ({ aluno: s, motivo: motivoIrmao(aluno, s) }))
    .filter((x) => x.motivo);
}

/**
 * Quem muda ao vincular `aluno` e `outro`. Usa a família que já existir; se
 * os dois já têm famílias diferentes, junta tudo na do `aluno`.
 * Devolve [{ id, familiaId }] só de quem precisa mudar.
 */
export function vincular(aluno, outro, students = [], gerarId = novoFamiliaId) {
  const familiaId = aluno.familiaId || outro.familiaId || gerarId();
  const daFamiliaDoOutro = outro.familiaId ? students.filter((s) => s.familiaId === outro.familiaId) : [outro];
  const todos = new Map([[aluno.id, aluno], [outro.id, outro], ...daFamiliaDoOutro.map((s) => [s.id, s])]);
  return [...todos.values()].filter((s) => s.familiaId !== familiaId).map((s) => ({ id: s.id, familiaId }));
}

/** Tirar da família: se sobrar um só, ele também deixa de ter família. */
export function desvincular(aluno, students = []) {
  const restantes = irmaosVinculados(aluno, students);
  const mudam = [{ id: aluno.id, familiaId: null }];
  if (restantes.length === 1) mudam.push({ id: restantes[0].id, familiaId: null });
  return mudam;
}

/** Dia do próximo vencimento em aberto do aluno (ou null). */
export function diaDoVencimento(alunoId, payments = [], hoje = new Date()) {
  const hojeIso = paraISODia(hoje);
  const abertas = payments
    .filter((p) => p.studentId === alunoId && parcelaEmAberto(p) && p.dueDate)
    .map((p) => String(p.dueDate).slice(0, 10))
    .sort();
  const proxima = abertas.find((d) => d >= hojeIso) || abertas[abertas.length - 1];
  return proxima ? Number(proxima.slice(8, 10)) : null;
}

/**
 * Vencimentos da família. Decisão 1 (23/12): irmãos vencem no MESMO dia, para
 * receber uma cobrança só. `diferentes` = true quando há mais de um dia.
 */
export function vencimentosDaFamilia(membros = [], payments = [], hoje = new Date()) {
  const dias = membros.map((s) => ({ aluno: s, dia: diaDoVencimento(s.id, payments, hoje) })).filter((x) => x.dia);
  return { dias, diferentes: new Set(dias.map((x) => x.dia)).size > 1 };
}

/**
 * Matrícula nova de irmão: dados do responsável e endereço copiados, mesma
 * família e 1º vencimento no mesmo dia do irmão (decisão 1).
 */
export function dadosParaIrmao(aluno, payments = [], hoje = new Date(), gerarId = novoFamiliaId) {
  const dados = Object.fromEntries(CAMPOS_RESPONSAVEL.filter((k) => aluno?.[k]).map((k) => [k, aluno[k]]));
  // Sem parcela em aberto (ex.: pagou tudo), vale o dia do contrato dele.
  const diaDoContrato = Number(String(aluno?.dueDate || '').slice(8, 10)) || null;
  const dia = diaDoVencimento(aluno.id, payments, hoje) || diaDoContrato;
  return {
    ...dados,
    familiaId: aluno.familiaId || gerarId(),
    irmaoDe: { id: aluno.id, name: aluno.name || '', temFamilia: Boolean(aluno.familiaId) },
    ...(dia ? { vencimentoSugerido: proximaDataParaDia(dia, hoje) } : {}),
  };
}

/**
 * O que copiar do formulário para cada irmão ao salvar (só campos preenchidos:
 * campo em branco aqui não apaga o que o irmão tem). [{ id, dados }]
 */
export function copiaParaIrmaos(cadastro, irmaos = []) {
  const preenchidos = Object.fromEntries(CAMPOS_RESPONSAVEL.filter((k) => String(cadastro?.[k] || '').trim()).map((k) => [k, cadastro[k]]));
  return irmaos
    .map((s) => ({ id: s.id, dados: Object.fromEntries(Object.entries(preenchidos).filter(([k, v]) => (s[k] || '') !== v)) }))
    .filter((x) => Object.keys(x.dados).length > 0);
}
