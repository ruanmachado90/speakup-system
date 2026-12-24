// Cálculos da ficha do aluno na tela (components/students/FichaAluno.jsx).
// Puros. O PDF da ficha usa utils/fichaAluno.js; a situação da parcela é a mesma.
import { situacaoParcela } from './fichaAluno';
import { diaDaParcela, saldoDevedor } from './mensalidade';
import { paraISODia } from './matricula';

export { situacaoParcela };

/** Ano da parcela: anoLetivo (renovação) → year → ano do vencimento. */
export const anoDaParcela = (p) => Number(p?.anoLetivo || p?.year || String(p?.dueDate || '').slice(0, 4)) || null;

const ordem = (a, b) => diaDaParcela(a).localeCompare(diaDaParcela(b))
  || (Number(a.installmentNum) || 0) - (Number(b.installmentNum) || 0);

/**
 * Resumo do financeiro do aluno a partir das parcelas dele.
 * → { pagas, emAberto, vencidas, valorVencido, proxima, anos, anoPadrao }
 */
export function resumoFinanceiro(parcelas = [], hoje = new Date()) {
  const hojeYMD = paraISODia(hoje);
  const comSituacao = parcelas.map((p) => ({ p, s: situacaoParcela(p, hojeYMD) })).sort((a, b) => ordem(a.p, b.p));
  const de = (s) => comSituacao.filter((x) => x.s === s).map((x) => x.p);
  const vencidas = de('Vencido');
  const proxima = de('Pendente')[0] || null;
  const anos = [...new Set(parcelas.map(anoDaParcela).filter(Boolean))].sort((a, b) => a - b);
  const anoHoje = Number(hojeYMD.slice(0, 4));
  // Abre no ano da próxima parcela; sem ela, no ano atual ou no último que houver.
  const anoPadrao = (proxima && anoDaParcela(proxima))
    || (anos.includes(anoHoje) ? anoHoje : anos[anos.length - 1])
    || null;
  return {
    pagas: de('Pago').length,
    emAberto: vencidas.length + de('Pendente').length,
    vencidas: vencidas.length,
    valorVencido: vencidas.reduce((s, p) => s + saldoDevedor(p), 0),
    proxima,
    anos,
    anoPadrao,
  };
}

/** Parcelas de um ano, em ordem de vencimento. */
export const parcelasDoAno = (parcelas = [], ano) => parcelas.filter((p) => anoDaParcela(p) === ano).sort(ordem);

/** Idade completa em anos a partir de "AAAA-MM-DD"; data ruim → null. */
export function idade(nascimento, hoje = new Date()) {
  const m = String(nascimento || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const hojeYMD = paraISODia(hoje);
  const anos = Number(hojeYMD.slice(0, 4)) - Number(m[1]) - (hojeYMD.slice(5) < `${m[2]}-${m[3]}` ? 1 : 0);
  return anos >= 0 && anos < 120 ? anos : null;
}

/** Iniciais para o avatar: primeiro e último nome. */
export function iniciais(nome) {
  const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}
