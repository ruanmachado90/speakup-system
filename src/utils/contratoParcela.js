/**
 * De qual contrato é a parcela (22/12/2026): as criadas pela efetivação da
 * renovação têm `origem: 'renovacao'` e `anoLetivo`; as demais são do contrato
 * anterior (matrícula ou cobrança avulsa). Em 2027, a matrícula nova também cai
 * aqui: por isso o rótulo é "Sem renovação", não "Contrato anterior". Serve ao filtro "Contrato" do
 * Financeiro, para separar quem já está no valor novo de quem não renovou.
 */
export const ehDaRenovacao = (p) => p?.origem === 'renovacao';

export const FILTROS_CONTRATO = [
  { value: 'todos', label: 'Todos' },
  { value: 'renovacao', label: 'Renovação (valor novo)' },
  { value: 'anterior', label: 'Sem renovação (matrícula e avulsas)' },
];

export function filtrarPorContrato(parcelas = [], filtro = 'todos') {
  if (filtro === 'renovacao') return parcelas.filter(ehDaRenovacao);
  if (filtro === 'anterior') return parcelas.filter((p) => !ehDaRenovacao(p));
  return parcelas;
}

/** Texto do selo da parcela ("Renovação 2027") ou null. */
export const seloDoContrato = (p) => (ehDaRenovacao(p) ? `Renovação ${p.anoLetivo || ''}`.trim() : null);
