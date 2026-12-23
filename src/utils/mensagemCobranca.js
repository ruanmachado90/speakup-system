/**
 * Mensagem de cobrança por WhatsApp (23/12/2026). Uma só para o Financeiro e o
 * Dashboard (antes eram duas versões, e a do Financeiro procurava telefone em
 * campos que não existem: a conversa abria sem destinatário).
 *
 * Família (utils/familia.js): irmãos com parcela em aberto no MESMO dia vão
 * numa mensagem só, com cada filho, o link de cada um e o total. O link/Pix
 * único da família é a etapa 2 (janeiro).
 */
import { parcelaEmAberto } from './mensalidade';
import { telefoneDeEnvio } from './renovacao';
import { urlWhatsApp } from './renovacaoEnvio';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (p) => String(p?.dueDate || '').slice(0, 10);
const primeiroNome = (s) => String(s || '').trim().split(/\s+/)[0] || '';
const DESCRICAO_PADRAO = /^mensalidade\b/i;

/** Quem paga (responsável; aluno adulto paga a própria) e o aluno da parcela. */
export function pagadorDaParcela(payment, students = []) {
  const student = students.find((s) => s.id === payment?.studentId) || null;
  const aluno = payment?.studentName || student?.name || '-';
  const responsavel = String(student?.responsibleName || '').trim();
  return { student, aluno, pagador: responsavel || aluno, temResponsavel: Boolean(responsavel) };
}

/**
 * A parcela e as dos irmãos (mesma família) em aberto no mesmo dia, em ordem
 * de nome. Sem família, só a própria parcela.
 */
export function parcelasDaFamilia(payment, payments = [], students = []) {
  const familiaId = students.find((s) => s.id === payment?.studentId)?.familiaId;
  if (!familiaId || !parcelaEmAberto(payment)) return [payment];
  const daFamilia = new Set(students.filter((s) => s.familiaId === familiaId).map((s) => s.id));
  const juntas = payments.filter((p) => daFamilia.has(p.studentId) && parcelaEmAberto(p) && dia(p) === dia(payment));
  if (!juntas.some((p) => p.id === payment.id)) juntas.push(payment);
  const nome = (p) => pagadorDaParcela(p, students).aluno;
  return juntas.sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR'));
}

function quando(dueDate, hoje, plural = false) {
  const [venceu, vence] = plural ? ['venceram', 'vencem'] : ['venceu', 'vence'];
  const venc = new Date(`${dia({ dueDate })}T12:00:00`);
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 12);
  const dias = Math.round((venc - base) / 86400000);
  const data = venc.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  if (dias < 0) return { titulo: 'Cobrança vencida', frase: `${venceu} em *${data}* (há ${-dias} dia${dias === -1 ? '' : 's'})` };
  if (dias === 0) return { titulo: plural ? 'Cobranças vencem hoje' : 'Cobrança vence hoje', frase: `${vence} *hoje (${data})*` };
  return { titulo: dias <= 3 ? 'Cobrança próxima do vencimento' : 'Lembrete de cobrança', frase: `${vence} em *${data}* (daqui a ${dias} dia${dias === 1 ? '' : 's'})` };
}

/**
 * Texto da mensagem para as `parcelas` (todas do mesmo pagador e dia).
 * @param {{ parcelas: object[], students: object[], origem: string, hoje?: Date }} p
 */
export function mensagemCobranca({ parcelas, students = [], origem, hoje = new Date() }) {
  const [primeira] = parcelas;
  const { pagador } = pagadorDaParcela(primeira, students);
  const { titulo, frase } = quando(primeira.dueDate, hoje, parcelas.length > 1);
  const link = (p) => `${origem}/pagamento/${p.id}`;
  const extra = (p) => (p.description && !DESCRICAO_PADRAO.test(p.description) ? ` (${p.description})` : '');
  const pix = (p) => (p.pixCode ? `\n*Pix copia e cola:*\n${p.pixCode}` : '');

  let corpo;
  if (parcelas.length === 1) {
    const { aluno, temResponsavel } = pagadorDaParcela(primeira, students);
    const deQuem = temResponsavel ? `A mensalidade de *${primeiroNome(aluno)}*` : 'A sua mensalidade';
    corpo = `${deQuem}${extra(primeira)} no valor de *${brl(primeira.valuePlanned)}* ${frase}.\n\nPara ver a cobrança e pagar:\n${link(primeira)}${pix(primeira)}`;
  } else {
    const total = parcelas.reduce((s, p) => s + Number(p.valuePlanned || 0), 0);
    const itens = parcelas.map((p) => `• *${primeiroNome(pagadorDaParcela(p, students).aluno)}*${extra(p)}: ${brl(p.valuePlanned)}\n${link(p)}${pix(p)}`);
    corpo = `As mensalidades dos seus filhos ${frase}:\n\n${itens.join('\n\n')}\n\n*Total: ${brl(total)}*`;
  }
  return `*${titulo}*\n\nOlá, ${primeiroNome(pagador)}!\n\n${corpo}\n\nAtenciosamente,\n*Equipe SpeakUp*`;
}

/** Tudo de uma vez: parcelas da família, mensagem e link do WhatsApp. */
export function cobrancaWhatsApp(payment, { payments = [], students = [], origem, hoje } = {}) {
  const parcelas = parcelasDaFamilia(payment, payments, students);
  const texto = mensagemCobranca({ parcelas, students, origem, hoje });
  const { student } = pagadorDaParcela(payment, students);
  return { parcelas, texto, url: urlWhatsApp(telefoneDeEnvio(student), texto) };
}
