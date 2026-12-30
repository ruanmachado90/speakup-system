const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Mensalidade em vigor num ano. A virada (etapa 7 da renovação) troca o `fee`
 * do cadastro e guarda o contrato anterior em `renovacoes.{ano}`: um relatório
 * de um mês ANTERIOR à virada usa o valor antigo, não o do ano novo.
 */
export function feeNoAno(aluno, ano) {
  const viradas = Object.entries(aluno?.renovacoes || {})
    .filter(([y, r]) => r?.viradaEm && r.contratoAnterior && Number(ano) < Number(y))
    .sort(([x], [y]) => Number(x) - Number(y));
  return num(viradas.length ? viradas[0][1].contratoAnterior.fee : aluno?.fee);
}
