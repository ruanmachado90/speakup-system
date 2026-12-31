import { useEffect, useState } from 'react';
import { formatCurrency } from '../../utils/formatters';
import {
  CONDICAO, MODO_DESCONTO, BOLSAS_RAPIDAS, calcularMensalidade, condicaoDoAluno,
} from '../../utils/precoCurso';

const labelCls = 'text-sm font-bold text-slate-600 mb-1';
const inputCls = 'border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent bg-white';

const fmtNum = (n) => (n > 0 ? String(n) : '');

function Botao({ ativo, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
        ativo ? 'bg-accent text-white border-accent' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Valor do curso + condição (preço cheio, desconto ou bolsa) → mensalidade.
 *
 * Gera os inputs `fee`, `valorCheio`, `descontoPct`, `descontoMotivo` e
 * `bolsaPct` (lidos por lerCamposMatricula / lerBolsa / lerDesconto).
 *
 * `precoCurso` vem da tabela de Configurações e muda quando a secretaria troca
 * o curso; aí o valor do curso acompanha. Na edição, enquanto ninguém mexe,
 * a mensalidade continua a gravada (`aluno.fee`) — abrir a ficha não pode
 * mudar o valor de ninguém por arredondamento.
 */
export default function ValoresMensalidade({ aluno = {}, precoCurso = null, onFeeChange, accent = 'blue' }) {
  const [condicao, setCondicao] = useState(condicaoDoAluno(aluno));
  // Aluno antigo com bolsa/desconto e sem valor do curso gravado: o `fee` já
  // vem abatido, então não serve de valor do curso — fica em branco.
  const [valorCurso, setValorCurso] = useState(
    fmtNum(Number(aluno.valorCheio))
    || (condicaoDoAluno(aluno) === CONDICAO.CHEIO ? fmtNum(Number(aluno.fee)) : '')
    || fmtNum(Number(precoCurso))
  );
  const [modoDesconto, setModoDesconto] = useState(MODO_DESCONTO.PCT);
  const [descontoPct, setDescontoPct] = useState(fmtNum(Number(aluno.descontoPct)));
  const [valorFinal, setValorFinal] = useState('');
  const [motivo, setMotivo] = useState(aluno.descontoMotivo || '');
  const [bolsaPct, setBolsaPct] = useState(fmtNum(Number(aluno.bolsaPct)));
  const [tocado, setTocado] = useState(false);

  // Troca de curso: o valor do curso passa a ser o da tabela (se houver).
  // Ajuste durante a renderização (padrão do React para "estado derivado de
  // prop"), em vez de efeito, para não renderizar duas vezes.
  const [precoVisto, setPrecoVisto] = useState(precoCurso);
  if (precoVisto !== precoCurso) {
    setPrecoVisto(precoCurso);
    if (precoCurso > 0) {
      setValorCurso(String(precoCurso));
      setTocado(true);
    }
  }

  const mexer = (setter) => (v) => { setter(v); setTocado(true); };

  const calc = calcularMensalidade({ valorCurso, condicao, modoDesconto, descontoPct, valorFinal, bolsaPct });
  const feeGravado = aluno.fee != null && aluno.fee !== '' ? Number(aluno.fee) : null;
  const fee = !tocado && feeGravado != null ? feeGravado : calc.fee;

  useEffect(() => {
    onFeeChange?.(fee);
  }, [fee, onFeeChange]);

  const ring = accent === 'green' ? 'focus:ring-emerald-400' : 'focus:ring-accent';
  const bolsaNum = Number(bolsaPct) || 0;
  const outraBolsa = bolsaPct !== '' && !BOLSAS_RAPIDAS.includes(bolsaNum);
  const [bolsaOutra, setBolsaOutra] = useState(outraBolsa);

  // O que vai gravado: só o que vale para a condição escolhida.
  const descontoGravado = condicao === CONDICAO.DESCONTO && !calc.erro ? calc.descontoPct : 0;
  const bolsaGravada = condicao === CONDICAO.BOLSA && !calc.erro ? calc.bolsaPct : 0;
  // Sem mexer na edição, preserva o que já estava gravado.
  const descontoHidden = !tocado ? Number(aluno.descontoPct) || 0 : descontoGravado;
  const bolsaHidden = !tocado ? Number(aluno.bolsaPct) || 0 : bolsaGravada;
  const valorCheioHidden = !tocado ? Number(aluno.valorCheio) || (condicao === CONDICAO.CHEIO ? calc.valorCheio : '') || '' : calc.valorCheio || '';

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col">
          <label htmlFor="valor-curso" className={labelCls}>Valor do curso (R$)</label>
          <input id="valor-curso" type="number" min="0.01" step="0.01" inputMode="decimal" required={tocado}
            value={valorCurso} onChange={(e) => mexer(setValorCurso)(e.target.value)}
            placeholder={precoCurso ? '' : 'Ex: 270.00'} className={`${inputCls} ${ring}`} />
          <p className="text-xs text-slate-400 mt-1">
            {precoCurso ? `Tabela do curso: ${formatCurrency(precoCurso)}.` : 'Curso sem preço em Configurações: digite o valor.'}
          </p>
        </div>
        <div className="flex flex-col">
          <span className={labelCls}>Condição</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Condição da mensalidade">
            <Botao ativo={condicao === CONDICAO.CHEIO} onClick={() => mexer(setCondicao)(CONDICAO.CHEIO)}>Preço cheio</Botao>
            <Botao ativo={condicao === CONDICAO.DESCONTO} onClick={() => mexer(setCondicao)(CONDICAO.DESCONTO)}>Desconto</Botao>
            <Botao ativo={condicao === CONDICAO.BOLSA} onClick={() => mexer(setCondicao)(CONDICAO.BOLSA)}>Aluno bolsista</Botao>
          </div>
        </div>
      </div>

      {condicao === CONDICAO.DESCONTO && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de desconto">
            <Botao ativo={modoDesconto === MODO_DESCONTO.PCT} onClick={() => mexer(setModoDesconto)(MODO_DESCONTO.PCT)}>Em porcentagem</Botao>
            <Botao ativo={modoDesconto === MODO_DESCONTO.VALOR} onClick={() => mexer(setModoDesconto)(MODO_DESCONTO.VALOR)}>Mensalidade combinada</Botao>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {modoDesconto === MODO_DESCONTO.PCT ? (
              <div className="flex flex-col">
                <label htmlFor="desconto-pct" className={labelCls}>Desconto (%)</label>
                <input id="desconto-pct" type="number" min="0.01" max="99.99" step="0.01" inputMode="decimal" required
                  value={descontoPct} onChange={(e) => mexer(setDescontoPct)(e.target.value)} className={`${inputCls} ${ring}`} />
              </div>
            ) : (
              <div className="flex flex-col">
                <label htmlFor="valor-final" className={labelCls}>Mensalidade combinada (R$)</label>
                <input id="valor-final" type="number" min="0.01" step="0.01" inputMode="decimal" required
                  value={valorFinal} onChange={(e) => mexer(setValorFinal)(e.target.value)} className={`${inputCls} ${ring}`} />
              </div>
            )}
            <div className="flex flex-col">
              <label htmlFor="desconto-motivo" className={labelCls}>Motivo do desconto</label>
              <input id="desconto-motivo" type="text" maxLength={80} value={motivo}
                onChange={(e) => mexer(setMotivo)(e.target.value)} placeholder="Ex: parceria com empresa" className={`${inputCls} ${ring}`} />
            </div>
          </div>
        </div>
      )}

      {condicao === CONDICAO.BOLSA && (
        <div className="space-y-2">
          <span className={labelCls}>Bolsa</span>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Porcentagem da bolsa">
            {BOLSAS_RAPIDAS.map((p) => (
              <Botao key={p} ativo={!bolsaOutra && bolsaNum === p} onClick={() => { setBolsaOutra(false); mexer(setBolsaPct)(String(p)); }}>
                {p === 100 ? '100% (integral)' : `${p}%`}
              </Botao>
            ))}
            <Botao ativo={bolsaOutra} onClick={() => { setBolsaOutra(true); mexer(setBolsaPct)(''); }}>Outra</Botao>
            {bolsaOutra && (
              <input aria-label="Bolsa (%)" type="number" min="0.01" max="100" step="0.01" inputMode="decimal" required
                value={bolsaPct} onChange={(e) => mexer(setBolsaPct)(e.target.value)} placeholder="%" className={`${inputCls} ${ring} w-24`} />
            )}
          </div>
          <p className="text-xs text-slate-400">Bolsa não soma com desconto: o aluno bolsista fica só com a bolsa.</p>
        </div>
      )}

      <div className={`rounded-lg px-3 py-2.5 text-sm border ${calc.erro && tocado ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-white border-slate-200 text-slate-700'}`} aria-live="polite">
        {tocado && calc.erro ? calc.erro : (
          <>
            Mensalidade: <span className="font-bold tabular-nums">{fee != null ? formatCurrency(fee) : '—'}</span>
            {condicao === CONDICAO.DESCONTO && descontoGravado > 0 && ` · desconto de ${String(descontoGravado).replace('.', ',')}%`}
            {condicao === CONDICAO.BOLSA && bolsaGravada > 0 && ` · bolsa de ${String(bolsaGravada).replace('.', ',')}%`}
            {condicao === CONDICAO.BOLSA && bolsaGravada >= 100 && ' · nenhuma parcela é gerada'}
          </>
        )}
      </div>

      <input type="hidden" name="fee" value={fee != null && !(tocado && calc.erro) ? fee : ''} />
      <input type="hidden" name="valorCheio" value={valorCheioHidden} />
      <input type="hidden" name="descontoPct" value={descontoHidden} />
      <input type="hidden" name="descontoMotivo" value={!tocado ? aluno.descontoMotivo || '' : descontoGravado > 0 ? motivo.trim() : ''} />
      <input type="hidden" name="bolsaPct" value={bolsaHidden} />
    </div>
  );
}
