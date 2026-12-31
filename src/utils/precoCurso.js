/**
 * Preço por curso, desconto e bolsa na matrícula (31/12/2026, pedido do Ruan).
 *
 *  - Preço do curso: tabela em Configurações (`parametros.precoPorCurso`,
 *    { 'TEENS': 270, ... }). Ao escolher o curso, a matrícula já traz o valor.
 *  - Desconto (parceria, combinado com a família): por porcentagem OU digitando
 *    a mensalidade final combinada — aí o sistema calcula a porcentagem.
 *  - Bolsa: coisa separada do desconto (aluno bolsista, 100%, 50%...). Bolsa e
 *    desconto NÃO somam: o aluno tem um ou outro, como já é na renovação
 *    (utils/renovacao.js · descontoAplicavel, vale o maior).
 *
 * `fee` continua sendo o que o aluno paga por mês (é o que as parcelas e os
 * relatórios usam). Junto ficam gravados `valorCheio` (preço do curso),
 * `descontoPct` + `descontoMotivo` e `bolsaPct`, para a ficha e o relatório
 * mostrarem quanto deixou de entrar e por quê.
 */

export const CONDICAO = { CHEIO: 'cheio', DESCONTO: 'desconto', BOLSA: 'bolsa' };
export const MODO_DESCONTO = { PCT: 'pct', VALOR: 'valor' };
export const BOLSAS_RAPIDAS = [100, 50, 25];

const arred2 = (n) => Math.round(n * 100) / 100;
const limitarPct = (v) => Math.min(100, Math.max(0, Number(v) || 0));

/** "1.234,56", "270,00", "270.5" ou número → número (NaN se vazio/inválido). */
export function numeroBR(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace(/^r\$\s*/i, '').replace(/\s/g, '');
  if (!s) return NaN;
  const normal = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  return Number(normal);
}

/** Preço do curso na tabela, ou null se não houver (a secretaria digita). */
export function precoDoCurso(precoPorCurso, curso) {
  if (!curso || !precoPorCurso || typeof precoPorCurso !== 'object') return null;
  const v = Number(precoPorCurso[curso]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Mensalidade final a partir do preço do curso e da condição escolhida.
 *
 * @param {object} p
 * @param {number|string} p.valorCurso  preço do curso (cheio)
 * @param {'cheio'|'desconto'|'bolsa'} p.condicao
 * @param {'pct'|'valor'} [p.modoDesconto]
 * @param {number|string} [p.descontoPct]  quando modo = pct
 * @param {number|string} [p.valorFinal]   quando modo = valor (mensalidade combinada)
 * @param {number|string} [p.bolsaPct]
 * @returns {{ fee: number|null, valorCheio: number|null, descontoPct: number, bolsaPct: number, erro: string|null }}
 */
export function calcularMensalidade({ valorCurso, condicao = CONDICAO.CHEIO, modoDesconto = MODO_DESCONTO.PCT, descontoPct, valorFinal, bolsaPct }) {
  const cheio = numeroBR(valorCurso);
  const vazio = { fee: null, valorCheio: null, descontoPct: 0, bolsaPct: 0 };
  if (!(cheio > 0)) return { ...vazio, erro: 'Informe o valor do curso.' };
  const valorCheio = arred2(cheio);

  if (condicao === CONDICAO.BOLSA) {
    const pct = limitarPct(numeroBR(bolsaPct));
    if (!(pct > 0)) return { ...vazio, valorCheio, erro: 'Informe a porcentagem da bolsa.' };
    return { fee: arred2(valorCheio * (1 - pct / 100)), valorCheio, descontoPct: 0, bolsaPct: arred2(pct), erro: null };
  }

  if (condicao === CONDICAO.DESCONTO) {
    if (modoDesconto === MODO_DESCONTO.VALOR) {
      const final = numeroBR(valorFinal);
      if (!(final > 0)) return { ...vazio, valorCheio, erro: 'Informe a mensalidade combinada.' };
      if (final > valorCheio) return { ...vazio, valorCheio, erro: 'A mensalidade combinada é maior que o valor do curso.' };
      const fee = arred2(final);
      return { fee, valorCheio, descontoPct: arred2((1 - fee / valorCheio) * 100), bolsaPct: 0, erro: null };
    }
    const pct = numeroBR(descontoPct);
    if (!(pct > 0)) return { ...vazio, valorCheio, erro: 'Informe a porcentagem do desconto.' };
    if (pct >= 100) return { ...vazio, valorCheio, erro: 'Desconto de 100% é bolsa integral: use "Aluno bolsista".' };
    return { fee: arred2(valorCheio * (1 - pct / 100)), valorCheio, descontoPct: arred2(pct), bolsaPct: 0, erro: null };
  }

  return { fee: valorCheio, valorCheio, descontoPct: 0, bolsaPct: 0, erro: null };
}

/** Condição de um aluno já cadastrado (para abrir a edição como está). */
export function condicaoDoAluno(aluno = {}) {
  if (Number(aluno.bolsaPct) > 0) return CONDICAO.BOLSA;
  if (Number(aluno.descontoPct) > 0) return CONDICAO.DESCONTO;
  return CONDICAO.CHEIO;
}

/** Bolsa integral: mensalidade zero e nenhuma parcela gerada. */
export const ehBolsaIntegral = (campos = {}) => Number(campos.bolsaPct) >= 100;

/** Lê desconto (e motivo) do formulário. Sem os campos, não grava nada. */
export function lerDesconto(formData) {
  if (!formData.has('descontoPct')) return {};
  const pct = numeroBR(formData.get('descontoPct'));
  const motivo = String(formData.get('descontoMotivo') || '').trim();
  const temDesconto = Number.isFinite(pct) && pct > 0;
  return {
    descontoPct: temDesconto ? arred2(Math.min(100, pct)) : 0,
    descontoMotivo: temDesconto ? motivo : '',
  };
}

/**
 * Quanto o aluno deixa de pagar por mês, para a ficha e o relatório.
 * null quando não há valor do curso gravado ou não há desconto/bolsa.
 */
export function abatimentoDoAluno(aluno = {}) {
  const cheio = Number(aluno.valorCheio) || 0;
  const fee = Number(aluno.fee) || 0;
  const bolsa = Number(aluno.bolsaPct) || 0;
  const desconto = Number(aluno.descontoPct) || 0;
  if (!(cheio > 0) || (!(bolsa > 0) && !(desconto > 0))) return null;
  const valor = arred2(Math.max(0, cheio - fee));
  if (!(valor > 0)) return null;
  return bolsa > 0
    ? { tipo: CONDICAO.BOLSA, pct: bolsa, valor, valorCheio: cheio }
    : { tipo: CONDICAO.DESCONTO, pct: desconto, valor, valorCheio: cheio, motivo: aluno.descontoMotivo || '' };
}

/** Soma dos descontos e bolsas de uma lista de alunos (R$/mês). */
export function resumoAbatimentos(alunos = []) {
  const r = { desconto: { alunos: 0, valor: 0 }, bolsa: { alunos: 0, valor: 0 }, total: 0 };
  for (const a of alunos) {
    const ab = abatimentoDoAluno(a);
    if (!ab) continue;
    r[ab.tipo].alunos += 1;
    r[ab.tipo].valor = arred2(r[ab.tipo].valor + ab.valor);
  }
  r.total = arred2(r.desconto.valor + r.bolsa.valor);
  return r;
}

const brlTexto = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pctTexto = (n) => `${String(Math.round(Number(n) * 100) / 100).replace('.', ',')}%`;

/**
 * Uma linha para a ficha: "Curso R$ 270,00 · desconto 10% (parceria)" ou
 * "Curso R$ 270,00 · bolsa 50%". null quando o aluno paga o preço cheio.
 */
export function textoAbatimento(aluno = {}) {
  const ab = abatimentoDoAluno(aluno);
  if (!ab) return null;
  const base = `Curso ${brlTexto(ab.valorCheio)}`;
  if (ab.tipo === CONDICAO.BOLSA) return `${base} · bolsa ${pctTexto(ab.pct)}`;
  return `${base} · desconto ${pctTexto(ab.pct)}${ab.motivo ? ` (${ab.motivo})` : ''}`;
}
