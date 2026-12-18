/**
 * Bolsa de estudos no cadastro do aluno.
 *
 * `bolsaPct` (0–100; 100 = integral) e `valorCheio` (a mensalidade sem bolsa).
 * A mensalidade do aluno (`fee`) continua sendo o que ele paga hoje; o valor
 * cheio existe para a renovação partir do preço real do curso (+ reajuste) e
 * aplicar a bolsa como desconto — sem ele, o reajuste incidiria sobre o valor
 * já com bolsa e o desconto de renovação somaria com a bolsa.
 */

const numero = (v) => {
  if (v === null || v === undefined) return NaN;
  const s = String(v).trim().replace(/\s/g, '');
  if (!s) return NaN;
  // "1.234,56" (pt-BR) ou "1234.56" (input type=number)
  const normal = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  return Number(normal);
};

const arred2 = (n) => Math.round(n * 100) / 100;

/** Lê os campos de bolsa de um FormData (ou qualquer objeto com get/has). */
export function lerBolsa(formData) {
  if (!formData.has('bolsaPct') && !formData.has('valorCheio')) return {};
  const pct = numero(formData.get('bolsaPct'));
  const cheio = numero(formData.get('valorCheio'));
  return {
    bolsaPct: Number.isFinite(pct) ? Math.min(100, Math.max(0, arred2(pct))) : 0,
    valorCheio: Number.isFinite(cheio) && cheio > 0 ? arred2(cheio) : 0,
  };
}

/** Mensalidade com a bolsa aplicada (R$, 2 casas). */
export function valorComBolsa(valorCheio, bolsaPct) {
  const cheio = Number(valorCheio) || 0;
  const pct = Math.min(100, Math.max(0, Number(bolsaPct) || 0));
  return arred2(cheio * (1 - pct / 100));
}
