/**
 * Parâmetros de negócio da SpeakUp usados pelos relatórios.
 *
 * Estes são os PADRÕES. Em produção eles são sobrescritos pelo documento
 * `artifacts/<APP_ID>/public/data/config/parametros` no Firestore (editável
 * pela tela de Configurações). Nunca hardcodar estes valores fora daqui.
 *
 * Custo do professor (regime CLT):
 *   custo da turma no mês = horas/mês da turma × valorHoraAula × (1 + encargos%)
 *   Ex.: 4h × R$ 23 × 1,70 = R$ 156,40 ;  8h × R$ 23 × 1,70 = R$ 312,80
 *
 * A mensalidade é individual por aluno (`student.fee`). O preço de cada curso
 * (`precoPorCurso`) só preenche a matrícula: a secretaria ainda aplica desconto
 * ou bolsa, e o que vale é o `fee` gravado no aluno (utils/precoCurso.js).
 */

export const PARAMETROS_PADRAO = {
  // Custo do professor
  valorHoraAula: 23,        // R$ pagos ao professor por hora-aula
  encargosProfessorPct: 70, // % de encargos sobre a hora-aula (fator CLT ≈ 70%)
  horasMensaisPadraoTurma: 4, // usado quando a turma não tem "horas/mês" cadastrado

  // Metas para os alertas automáticos do relatório
  metaChurnPct: 5,
  metaInadimplenciaPct: 5,
  metaOcupacaoPct: 60,
};

/**
 * Orçamento mensal em R$ por grupo de custo (ids de GRUPOS em
 * utils/despesasAnalise.js). Zero ou ausente = sem meta própria; a tela de
 * Despesas cai na faixa de referência do setor. Fica fora de
 * PARAMETROS_PADRAO porque é um mapa, não um número.
 */
export const ORCAMENTO_PADRAO = {};

/**
 * Preço da mensalidade por curso (R$), pela chave de CURSOS
 * (constants/turmasConfig.js). Vazio = a matrícula pede o valor digitado.
 * Zero é guardado como "sem preço" (o merge do Firestore não apaga chave).
 */
export const PRECO_POR_CURSO_PADRAO = {};

/** Mescla os parâmetros salvos com os padrões, ignorando campos inválidos. */
export function resolverParametros(salvos) {
  const out = { ...PARAMETROS_PADRAO, orcamentoDespesas: { ...ORCAMENTO_PADRAO }, precoPorCurso: { ...PRECO_POR_CURSO_PADRAO } };
  if (salvos && typeof salvos === 'object') {
    for (const chave of Object.keys(PARAMETROS_PADRAO)) {
      const v = Number(salvos[chave]);
      if (Number.isFinite(v) && v >= 0) out[chave] = v;
    }
    const orc = salvos.orcamentoDespesas;
    if (orc && typeof orc === 'object') {
      for (const [grupo, valor] of Object.entries(orc)) {
        const v = Number(valor);
        if (Number.isFinite(v) && v > 0) out.orcamentoDespesas[grupo] = v;
      }
    }
    const precos = salvos.precoPorCurso;
    if (precos && typeof precos === 'object') {
      for (const [curso, valor] of Object.entries(precos)) {
        const v = Number(valor);
        if (Number.isFinite(v) && v >= 0) out.precoPorCurso[curso] = Math.round(v * 100) / 100;
      }
    }
  }
  return out;
}

/** Custo efetivo de uma hora-aula, já com encargos. */
export function custoHoraAula(params = PARAMETROS_PADRAO) {
  return Number(params.valorHoraAula || 0) * (1 + Number(params.encargosProfessorPct || 0) / 100);
}
