import { useState } from 'react';
import { formatCurrency } from '../../utils/formatters';
import { valorComBolsa } from '../../utils/bolsa';

const inputCls = 'border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent';

/**
 * Bolsa de estudos: % (0–100) e a mensalidade sem bolsa (valor cheio).
 * A renovação parte do valor cheio + reajuste e aplica a bolsa como desconto
 * (não acumula com os outros descontos). `onUsarComoMensalidade` aparece só na
 * edição, onde a mensalidade é controlada pelo formulário.
 */
export default function BolsaFields({ aluno = {}, onUsarComoMensalidade }) {
  const [pct, setPct] = useState(aluno.bolsaPct > 0 ? String(aluno.bolsaPct) : '');
  const [cheio, setCheio] = useState(aluno.valorCheio > 0 ? String(aluno.valorCheio) : '');
  const pctNum = Number(pct) || 0;
  const cheioNum = Number(cheio) || 0;
  // Abre sozinho só se o aluno já tem bolsa; depois é o usuário quem abre/fecha
  // (amarrar ao % fecharia a caixa no meio da digitação).
  const [abertoDeInicio] = useState(aluno.bolsaPct > 0);
  const comBolsa = pctNum > 0 && cheioNum > 0 ? valorComBolsa(cheioNum, pctNum) : null;

  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" open={abertoDeInicio}>
      <summary className="text-xs font-bold text-slate-500 cursor-pointer">
        Bolsa de estudos{pctNum > 0 ? ` · ${String(pctNum).replace('.', ',')}%` : ''}
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <div className="flex flex-col">
          <label htmlFor="bolsaPct" className="text-sm font-bold text-slate-600 mb-1">Bolsa (%)</label>
          <input id="bolsaPct" name="bolsaPct" type="number" min="0" max="100" step="0.01" inputMode="decimal"
            value={pct} onChange={(e) => setPct(e.target.value)} placeholder="0 = sem bolsa · 100 = integral" className={inputCls} />
        </div>
        <div className="flex flex-col">
          <label htmlFor="valorCheio" className="text-sm font-bold text-slate-600 mb-1">Mensalidade sem bolsa (R$)</label>
          <input id="valorCheio" name="valorCheio" type="number" min="0" step="0.01" inputMode="decimal"
            value={cheio} onChange={(e) => setCheio(e.target.value)} required={pctNum > 0} className={inputCls} />
        </div>
      </div>
      {pctNum > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
          {comBolsa !== null ? (
            <p>Com a bolsa: <span className="font-semibold text-slate-800 tabular-nums">{formatCurrency(comBolsa)}</span> por mês.</p>
          ) : (
            <p>Informe a mensalidade sem bolsa: a renovação parte dela.</p>
          )}
          {comBolsa !== null && onUsarComoMensalidade && (
            <button type="button" onClick={() => onUsarComoMensalidade(comBolsa)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">
              Usar como mensalidade
            </button>
          )}
        </div>
      )}
    </details>
  );
}
