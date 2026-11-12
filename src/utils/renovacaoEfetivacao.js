/**
 * Efetivação da renovação (etapa 5 do docs/rematricula/PLANO.md). Puro: decide
 * o que gravar; quem grava (numa transação) é useRenovacoes.
 *
 * Efetivar = criar as parcelas do ano novo e, no mesmo lote, cancelar as
 * parcelas em aberto do contrato antigo que caem no ano novo. `fee`,
 * `createdAt` e o resto do cadastro NÃO mudam aqui (só na virada, etapa 7).
 *
 * A página da família mostra os valores; a efetivação RECALCULA (base,
 * irmão, prazo) e aponta a diferença, se houver, antes de gravar.
 */
import {
  STATUS, opcoesDePlano, planoDaCampanha, datasDosPagamentos, montarParcelasRenovacao,
  parcelasAntigasDoAno, pendencias, descontosExtras,
} from './renovacao';
import { ehAutomatica } from './renovacaoAutomatica';

const S = STATUS;
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Pode ser efetivado: respondido (pela família ou no balcão) ou aguardando regularização. */
export const podeEfetivar = (convite) => [S.RESPONDIDA, S.AGUARDANDO].includes(convite?.status) && Boolean(convite?.resposta);

/** Pode reabrir (família quer trocar o plano): só antes de efetivar. */
export const podeReabrir = (convite) => [S.RESPONDIDA, S.AGUARDANDO].includes(convite?.status);

/** ms de um Timestamp do Firestore, número, Date ou texto ISO. */
export function emMs(t) {
  if (t == null) return null;
  if (typeof t === 'number') return t;
  if (t instanceof Date) return t.getTime();
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (typeof t.seconds === 'number') return t.seconds * 1000;
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Id fixo das parcelas da renovação: repetir a efetivação (clique duplo,
 * duas abas, rede caindo no meio) cai nos MESMOS documentos e não duplica.
 */
export const idParcelaRenovacao = (codigo, n) => `${codigo}_${String(n).padStart(2, '0')}`;

export const MOTIVO_SUBSTITUIDA = (ano) => `Substituída pela renovação ${ano}`;

/**
 * Tudo o que a efetivação de UM convite vai fazer, sem gravar nada.
 *
 * @param {object} p
 * @param {object} p.convite     renovacoes/{codigo} (com `codigo`)
 * @param {object} p.campanha
 * @param {object} p.student     cadastro do aluno (com `id`)
 * @param {Array}  p.parcelas    TODAS as parcelas do aluno (com `id`)
 * @param {object} [p.contrato]  contratos/{id}_{ano}: valores que a família viu
 * @param {Date}   [p.hoje]
 * @param {object} [p.opcoes]
 * @param {boolean} [p.opcoes.efetivarComPendencia]  negociado: efetiva mesmo com parcela vencida
 * @param {boolean} [p.opcoes.manterDescontoNoPrazo] negociado: mantém o desconto de renovação no prazo mesmo sem estar em dia
 * @param {boolean} [p.opcoes.pagasResolvidas]       a secretaria já resolveu as parcelas do ano novo já pagas (ficam como estão)
 * @returns {{
 *   acao: 'efetivar' | 'aguardar' | 'nenhuma',
 *   motivos: string[],      // por que não dá (acao 'nenhuma')
 *   avisos: string[],       // o que a secretaria precisa saber antes de confirmar
 *   pendencia, pagas, calculo, plano, datas,
 *   novas: Array<{ id, dados }>, cancelar: string[],
 *   diferenca: { antes, depois } | null,
 *   perdeuDescontoNoPrazo: boolean,
 * }}
 */
export function prepararEfetivacao({ convite, campanha, student, parcelas = [], contrato = null, hoje = new Date(), opcoes = {} }) {
  const base = {
    acao: 'nenhuma', motivos: [], avisos: [], pendencia: { quantidade: 0, valor: 0 }, pagas: [],
    calculo: null, plano: null, datas: [], novas: [], cancelar: [], diferenca: null, perdeuDescontoNoPrazo: false,
  };
  if (!podeEfetivar(convite)) return { ...base, motivos: ['Este convite ainda não foi respondido (ou já foi efetivado).'] };
  if (!student) return { ...base, motivos: ['Aluno não encontrado no cadastro.'] };
  if (student.status !== 'ativo') return { ...base, motivos: ['A matrícula deste aluno não está ativa.'] };

  const ano = convite.anoLetivo;
  const { planoId, diaVencimento, formaPagamento } = convite.resposta;
  let plano;
  try { plano = planoDaCampanha(campanha, planoId); } catch (e) { return { ...base, motivos: [e.message] }; }

  // Só o contrato antigo conta como pendência (as parcelas novas ainda não existem).
  const antigasDoAluno = parcelas.filter((p) => p.origem !== 'renovacao');
  const pendencia = pendencias(antigasDoAluno, hoje);
  const comPendencia = pendencia.quantidade > 0;
  const avisos = [];

  // Com parcela vencida, a renovação espera (salvo negociação explícita).
  if (comPendencia && !opcoes.efetivarComPendencia) {
    return {
      ...base,
      pendencia,
      acao: convite.status === S.AGUARDANDO ? 'nenhuma' : 'aguardar',
      motivos: convite.status === S.AGUARDANDO
        ? [`Continua com ${pendencia.quantidade} parcela(s) vencida(s) (${brl(pendencia.valor)}).`]
        : [],
      avisos: [`${pendencia.quantidade} parcela(s) vencida(s) (${brl(pendencia.valor)}): a renovação fica "Aguardando regularização" até quitar.`],
    };
  }

  const respondidaEm = emMs(convite.resposta.respondidaEm);
  // Os mesmos descontos que a família viu: irmão, bolsa, desconto especial e,
  // na renovação automática, o "no prazo" garantido (vale o maior, não acumula).
  const desc = { irmao: Boolean(convite.descontoIrmao), extras: descontosExtras(convite) };
  const noPrazoGarantido = ehAutomatica(convite.resposta);
  let { opcoes: lista } = opcoesDePlano({ campanha, mensalidadeBaseCentavos: convite.mensalidadeBaseCentavos, respondidaEm, noPrazoGarantido, ...desc });
  let calculo = lista.find((o) => o.planoId === planoId);

  // Decisão 12: o desconto de renovação no prazo exige estar em dia com o ano atual.
  let perdeuDescontoNoPrazo = false;
  if (comPendencia && calculo.desconto?.id === 'renovacao_no_prazo' && calculo.desconto.condicao?.emDia) {
    if (opcoes.manterDescontoNoPrazo) {
      avisos.push('Desconto de renovação no prazo mantido por negociação, mesmo com parcela vencida.');
    } else {
      perdeuDescontoNoPrazo = true;
      ({ opcoes: lista } = opcoesDePlano({ campanha, mensalidadeBaseCentavos: convite.mensalidadeBaseCentavos, respondidaEm: null, ...desc }));
      calculo = lista.find((o) => o.planoId === planoId);
      avisos.push('Sem o desconto de renovação no prazo: há parcela vencida (marque "manter o desconto" se foi negociado).');
    }
  }
  if (comPendencia) avisos.push(`Efetivando com ${pendencia.quantidade} parcela(s) vencida(s) (${brl(pendencia.valor)}), que continuam em aberto.`);

  // Contrato antigo que invade o ano novo: em aberto → cancela; já paga → a secretaria decide.
  const antigas = parcelasAntigasDoAno(antigasDoAluno, ano);
  if (antigas.bloqueiam.length && !opcoes.pagasResolvidas) {
    return {
      ...base,
      pendencia, pagas: antigas.bloqueiam, calculo, plano,
      motivos: [`${antigas.bloqueiam.length} parcela(s) de ${ano} do contrato atual já paga(s). Combine com a família (abater ou devolver) e marque "já resolvi" para efetivar.`],
    };
  }
  if (antigas.bloqueiam.length) {
    avisos.push(`${antigas.bloqueiam.length} parcela(s) de ${ano} já paga(s) ficam como estão (resolvido com a família).`);
  }

  const datas = datasDosPagamentos({ ano, meses: plano.meses, dia: diaVencimento });
  const novas = montarParcelasRenovacao({
    studentId: student.id,
    studentName: student.name || convite.alunoNome || '',
    course: student.course,
    professorId: student.professorId,
    valores: calculo,
    datas,
    renovacaoId: convite.codigo,
    anoLetivo: ano,
  }).map((dados, i) => ({ id: idParcelaRenovacao(convite.codigo, i + 1), dados: { ...dados, formaPagamentoPrevista: formaPagamento || null } }));

  let diferenca = null;
  if (contrato && (contrato.valorPagamentoCentavos !== calculo.valorPagamento || contrato.totalCentavos !== calculo.total)) {
    diferenca = {
      antes: { valorPagamento: contrato.valorPagamentoCentavos, total: contrato.totalCentavos },
      depois: { valorPagamento: calculo.valorPagamento, total: calculo.total },
    };
    avisos.push(`Valor diferente do contrato assinado: ${brl(contrato.valorPagamentoCentavos)} → ${brl(calculo.valorPagamento)} por pagamento.`);
  }

  return {
    ...base,
    acao: 'efetivar',
    avisos,
    pendencia,
    pagas: antigas.bloqueiam,
    calculo,
    plano,
    datas,
    novas,
    cancelar: antigas.cancelar.map((p) => p.id),
    diferenca,
    perdeuDescontoNoPrazo,
  };
}

/** Resumo no cadastro do aluno (`students.renovacoes.{ano}`): etiqueta e filtro em Alunos. */
export function resumoNoAluno({ convite, status, previa = null, agora }) {
  return {
    status,
    codigo: convite.codigo,
    planoId: convite.resposta?.planoId || null,
    mensalidadeCentavos: previa?.calculo?.mensalidade ?? convite.mensalidadeNovaCentavos ?? null,
    em: agora,
  };
}

/**
 * O que gravar, a partir da prévia. Devolve os patches; quem chama monta a
 * transação (parcelas novas com id fixo, canceladas, convite e aluno).
 */
export function gravacoesDaEfetivacao({ convite, previa, opcoes = {}, agora = Date.now(), por = null }) {
  const ano = convite.anoLetivo;
  if (previa.acao === 'aguardar') {
    return {
      novas: [],
      cancelar: [],
      convite: {
        status: S.AGUARDANDO,
        entradaHistorico: { evento: S.AGUARDANDO, pendencias: previa.pendencia.quantidade, em: agora, por },
      },
      aluno: resumoNoAluno({ convite, status: S.AGUARDANDO, previa, agora }),
    };
  }
  if (previa.acao !== 'efetivar') throw new Error(previa.motivos[0] || 'Nada a efetivar.');

  const { calculo } = previa;
  return {
    novas: previa.novas,
    cancelar: previa.cancelar.map((id) => ({
      id, patch: { status: 'cancelada', canceledAt: agora, cancelReason: MOTIVO_SUBSTITUIDA(ano) },
    })),
    convite: {
      status: S.EFETIVADA,
      efetivacao: {
        planoId: calculo.planoId,
        formaPagamento: convite.resposta.formaPagamento || null,
        diaVencimento: convite.resposta.diaVencimento,
        valores: {
          mensalidade: calculo.mensalidade,
          pagamentos: calculo.pagamentos,
          valorPagamento: calculo.valorPagamento,
          total: calculo.total,
          bruto: calculo.bruto,
          desconto: calculo.desconto
            ? { id: calculo.desconto.id, nome: calculo.desconto.nome, pct: calculo.desconto.pct, valor: calculo.desconto.valor, condicao: calculo.desconto.condicao ?? null }
            : null,
        },
        paymentIds: previa.novas.map((n) => n.id),
        canceladas: previa.cancelar,
        pagasMantidas: previa.pagas.map((p) => p.id),
        comPendencia: previa.pendencia.quantidade > 0,
        descontoNoPrazoMantido: Boolean(opcoes.manterDescontoNoPrazo && previa.pendencia.quantidade > 0),
        efetivadaEm: agora,
        efetivadaPor: por,
      },
      entradaHistorico: { evento: S.EFETIVADA, parcelas: previa.novas.length, canceladas: previa.cancelar.length, em: agora, por },
    },
    aluno: resumoNoAluno({ convite, status: S.EFETIVADA, previa, agora }),
  };
}

/**
 * Reabrir a resposta (família quer trocar o plano): o convite volta a
 * "aberta", a resposta antiga vai para o histórico e o contrato do ano é
 * apagado (a família assina de novo pelo mesmo link).
 */
export function patchReabrir(convite, { agora = Date.now(), por = null } = {}) {
  if (!podeReabrir(convite)) throw new Error('Só dá para reabrir uma resposta ainda não efetivada.');
  const r = convite.resposta || {};
  return {
    status: S.ABERTA,
    entradaHistorico: {
      evento: 'reaberta',
      respostaAnterior: { planoId: r.planoId || null, formaPagamento: r.formaPagamento || null, diaVencimento: r.diaVencimento ?? null, canal: r.canal || null },
      em: agora,
      por,
    },
  };
}

/** Convites do aluno que o cancelamento da matrícula encerra (tudo menos os já encerrados). */
export const convitesACancelar = (convites = []) =>
  convites.filter((c) => ![S.CANCELADA, S.EXPIRADA, S.NAO_RENOVARA].includes(c.status));

/**
 * Prévia do lote: quantos efetivam, quantos vão aguardar e quantos travam.
 * `previas` = [{ l, previa }].
 */
export function resumoDoLote(previas = []) {
  const por = (acao) => previas.filter((x) => x.previa.acao === acao);
  const efetivar = por('efetivar');
  return {
    efetivar,
    aguardar: por('aguardar'),
    travados: por('nenhuma'),
    parcelasNovas: efetivar.reduce((s, x) => s + x.previa.novas.length, 0),
    canceladas: efetivar.reduce((s, x) => s + x.previa.cancelar.length, 0),
    receitaCentavos: efetivar.reduce((s, x) => s + x.previa.calculo.total, 0),
  };
}
