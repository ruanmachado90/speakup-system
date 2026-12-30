/**
 * Virada do ano letivo (etapa 7 do docs/rematricula/PLANO.md). Puro: decide o
 * que gravar; quem grava (em lotes) é components/renovacao/ViradaAno.jsx.
 *
 * Durante a campanha, a efetivação criou as parcelas do ano novo, mas o
 * cadastro continuou com o contrato antigo (`fee`, `installments`, `dueDate`),
 * para o MRR de novembro e dezembro não inflar. Na virada, o cadastro de quem
 * renovou passa a ter o contrato novo, com entrada em `historicoMensalidade`.
 * `createdAt` e `course` não mudam (matrícula nova e turma são outra coisa).
 *
 * Quem não renovou NÃO é cancelado aqui: a lista mostra a situação e se o
 * contrato antigo ainda tem parcelas no ano novo; a secretaria decide.
 */
import { STATUS } from './renovacao';
import { parcelaEmAberto, entradaHistorico, MODO_PLANO } from './mensalidade';
import { statusRenovacao } from './fechamentoAno';

const diaISO = (v) => {
  if (!v) return null;
  if (typeof v === 'string') return v.slice(0, 10);
  const d = typeof v.toDate === 'function' ? v.toDate() : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const reais = (centavos) => Math.round(Number(centavos) || 0) / 100;
const mesmoValor = (a, b) => Math.round(Number(a || 0) * 100) === Math.round(Number(b || 0) * 100);

/** A virada só grava a partir de 1º de janeiro do ano novo (antes, o MRR de dezembro mudaria). */
export const podeAplicarVirada = (ano, hoje = new Date()) => hoje.getFullYear() >= Number(ano);

/** Já aplicada para este aluno neste ano (rodar de novo não regrava). */
export const viradaJaAplicada = (aluno, ano) => Boolean(aluno?.renovacoes?.[String(ano)]?.viradaEm);

/**
 * Contrato novo de UM convite efetivado: valor por pagamento, quantidade e
 * 1º vencimento, a partir das parcelas criadas na efetivação.
 */
export function contratoNovo(convite, parcelasDoAluno = []) {
  const ef = convite?.efetivacao || {};
  const ids = new Set(ef.paymentIds || []);
  const daRenovacao = parcelasDoAluno
    .filter((p) => p.status !== 'cancelada' && (ids.has(p.id) || (p.origem === 'renovacao' && p.renovacaoId === convite.codigo)))
    .sort((a, b) => String(diaISO(a.dueDate)).localeCompare(String(diaISO(b.dueDate))));
  const primeira = daRenovacao[0];
  const fee = ef.valores?.valorPagamento != null ? reais(ef.valores.valorPagamento) : Number(primeira?.valuePlanned) || null;
  const installments = Number(ef.valores?.pagamentos) || daRenovacao.length || null;
  return { fee, installments, dueDate: diaISO(primeira?.dueDate), parcelas: daRenovacao.length };
}

/**
 * Tudo o que a virada vai fazer, sem gravar nada.
 *
 * @returns {{
 *   aplicar: Array<{ studentId, nome, codigo, antes, depois, mudaValor }>,
 *   jaAplicados: Array<{ studentId, nome }>,
 *   travados: Array<{ studentId, nome, motivo }>,
 *   naoRenovaram: Array<{ studentId, nome, curso, situacao, abertasNoAno, pagasNoAno }>,
 *   resumo: object,
 * }}
 */
export function planejarVirada({ ano, convites = [], students = [], payments = [] }) {
  const porAluno = new Map();
  payments.forEach((p) => {
    if (!p.studentId) return;
    if (!porAluno.has(p.studentId)) porAluno.set(p.studentId, []);
    porAluno.get(p.studentId).push(p);
  });
  const porId = new Map(students.map((s) => [s.id, s]));
  const efetivados = convites.filter((c) => c.status === STATUS.EFETIVADA && Number(c.anoLetivo) === Number(ano));

  const aplicar = []; const jaAplicados = []; const travados = [];
  const renovou = new Set();
  efetivados.forEach((c) => {
    const aluno = porId.get(c.studentId);
    const nome = aluno?.name || c.alunoNome || '';
    renovou.add(c.studentId);
    if (!aluno) { travados.push({ studentId: c.studentId, nome, motivo: 'Aluno não encontrado no cadastro.' }); return; }
    if (aluno.status === 'cancelado') { travados.push({ studentId: aluno.id, nome, motivo: 'Matrícula cancelada depois da efetivação.' }); return; }
    if (viradaJaAplicada(aluno, ano)) { jaAplicados.push({ studentId: aluno.id, nome }); return; }
    const depois = contratoNovo(c, porAluno.get(aluno.id) || []);
    if (!depois.fee || !depois.installments || !depois.dueDate) {
      travados.push({ studentId: aluno.id, nome, motivo: 'Não achei as parcelas da renovação: confira no Financeiro.' });
      return;
    }
    const antes = { fee: Number(aluno.fee) || 0, installments: Number(aluno.installments) || null, dueDate: diaISO(aluno.dueDate) };
    aplicar.push({ studentId: aluno.id, nome, codigo: c.codigo, antes, depois, mudaValor: !mesmoValor(antes.fee, depois.fee) });
  });

  const prefixo = `${ano}-`;
  const naoRenovaram = students
    .filter((s) => s.status !== 'cancelado' && !renovou.has(s.id))
    .map((s) => {
      const doAno = (porAluno.get(s.id) || []).filter((p) => String(diaISO(p.dueDate) || '').startsWith(prefixo) && p.status !== 'cancelada');
      return {
        studentId: s.id,
        nome: s.name || '',
        curso: s.course || '',
        situacao: statusRenovacao(s, convites, Number(ano)),
        abertasNoAno: doAno.filter(parcelaEmAberto).length,
        pagasNoAno: doAno.filter((p) => !parcelaEmAberto(p)).length,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    aplicar, jaAplicados, travados, naoRenovaram,
    resumo: {
      renovados: efetivados.length,
      aplicar: aplicar.length,
      mudamValor: aplicar.filter((x) => x.mudaValor).length,
      jaAplicados: jaAplicados.length,
      travados: travados.length,
      naoRenovaram: naoRenovaram.length,
      semParcelasNoAno: naoRenovaram.filter((x) => x.abertasNoAno + x.pagasNoAno === 0).length,
    },
  };
}

/** O patch de um aluno (o componente põe o arrayUnion do histórico e grava). */
export function patchDaVirada(item, { ano, por = null, agora = Date.now() }) {
  const { antes, depois } = item;
  return {
    campos: {
      fee: depois.fee,
      installments: depois.installments,
      dueDate: depois.dueDate,
      [`renovacoes.${ano}.viradaEm`]: agora,
      [`renovacoes.${ano}.viradaPor`]: por,
      [`renovacoes.${ano}.contratoAnterior`]: antes,
    },
    historico: item.mudaValor
      ? entradaHistorico({ fee: depois.fee, feeAnterior: antes.fee, modo: MODO_PLANO, vigenteDesde: depois.dueDate, por, agora })
      : null,
  };
}
