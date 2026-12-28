// Busca por valor no Financeiro: a secretaria digita "320" (ou "320,00",
// "R$ 320", "1.200,50") e vê as parcelas com esse valor de mensalidade.
// Texto com letras continua sendo busca por nome — aqui devolve null.

export function valorDaBusca(termo) {
  if (termo == null) return null;
  const limpo = String(termo).trim().replace(/^r\$\s*/i, '').replace(/\s+/g, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(limpo)) return null;
  let normal = limpo;
  if (normal.includes(',')) normal = normal.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(normal)) normal = normal.replace(/\./g, '');
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

// Compara em centavos para evitar erro de ponto flutuante (320.1 vs 320.10).
export function mesmoValor(a, b) {
  return Math.round(Number(a || 0) * 100) === Math.round(Number(b || 0) * 100);
}

// Filtro da busca do Financeiro. Número → valor da mensalidade (valuePlanned);
// texto → combinaTexto(parcela, termoEmMinúsculas); vazio → tudo.
export function filtrarPorBusca(parcelas, termo, combinaTexto) {
  const valor = valorDaBusca(termo);
  if (valor !== null) return parcelas.filter(p => mesmoValor(p.valuePlanned, valor));
  if (!termo || !String(termo).trim()) return parcelas;
  const t = String(termo).toLowerCase();
  return parcelas.filter(p => combinaTexto(p, t));
}
