import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { BadgeCheck, ListChecks, RotateCcw, AlertTriangle, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { APP_ID } from '../../utils/constants';
import { ModalShell } from '../students/MatriculaModals';
import { prepararEfetivacao, resumoDoLote } from '../../utils/renovacaoEfetivacao';
import { planoDaCampanha } from '../../utils/renovacao';

const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const btnSec = 'px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body hover:bg-gr-50';
const btnPri = 'px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover disabled:opacity-50';
const caixaCls = 'rounded-su-sm border px-3 py-2 text-su-sm';

function Lista({ tom, itens }) {
  if (!itens.length) return null;
  const cls = tom === 'erro' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900';
  const Icone = tom === 'erro' ? XCircle : AlertTriangle;
  return (
    <ul className={`${caixaCls} ${cls} space-y-1`}>
      {itens.map((t) => <li key={t} className="flex gap-2"><Icone size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />{t}</li>)}
    </ul>
  );
}

function Opcao({ checked, onChange, children }) {
  return (
    <label className="flex items-start gap-2 text-su-sm text-content-body">
      <input type="checkbox" className="accent-accent mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** Contrato do ano assinado (para comparar o valor que a família viu). */
function useContratoDoAno(studentId, ano) {
  const [contrato, setContrato] = useState(undefined);
  useEffect(() => {
    let vivo = true;
    getDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'contratos', `${studentId}_${ano}`))
      .then((s) => vivo && setContrato(s.exists() ? s.data() : null))
      .catch(() => vivo && setContrato(null));
    return () => { vivo = false; };
  }, [studentId, ano]);
  return contrato;
}

/**
 * Prévia e confirmação da efetivação de UM aluno. A conta é refeita dentro da
 * transação na hora de gravar; aqui é o que a secretaria confere.
 */
export function EfetivarModal({ l, campanha, student, parcelas, onConfirmar, onClose }) {
  const c = l.convite;
  const [opcoes, setOpcoes] = useState({ efetivarComPendencia: false, manterDescontoNoPrazo: false, pagasResolvidas: false });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const contrato = useContratoDoAno(c.studentId, c.anoLetivo);
  const previa = useMemo(
    () => prepararEfetivacao({ convite: c, campanha, student, parcelas, contrato: contrato || null, opcoes }),
    [c, campanha, student, parcelas, contrato, opcoes]
  );
  const set = (k) => (v) => setOpcoes((o) => ({ ...o, [k]: v, ...(k === 'efetivarComPendencia' && !v ? { manterDescontoNoPrazo: false } : {}) }));
  const plano = (() => { try { return planoDaCampanha(campanha, c.resposta.planoId); } catch { return null; } })();
  const parcelaPorId = new Map(parcelas.map((p) => [p.id, p]));
  const temPendencia = previa.pendencia.quantidade > 0;
  const descontoCondicionado = campanha.descontoRenovacaoNoPrazo?.exigeEmDia !== false;

  const confirmar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    setErro('');
    try { await onConfirmar(opcoes); onClose(); } catch (err) { setErro(err.message); } finally { setSalvando(false); }
  };

  const rotulo = previa.acao === 'aguardar' ? 'Marcar "Aguardando regularização"' : 'Efetivar renovação';

  return (
    <ModalShell icon={<BadgeCheck size={18} />} iconBg="bg-accent" title={`Efetivar renovação ${c.anoLetivo}`} subtitle={l.nome} onClose={onClose}>
      <form onSubmit={confirmar} className="p-5 space-y-4">
        <div className={`${caixaCls} border-subtle bg-surface-sunken space-y-1`}>
          <p className="text-content-body">
            Escolha da família: <strong className="text-content-strong">{plano?.rotulo || c.resposta.planoId}</strong>
            {' · '}{c.resposta.formaPagamento} · dia {c.resposta.diaVencimento}
            {c.resposta.canal === 'balcao' && ' · no balcão'}
          </p>
          {previa.calculo && (
            <p className="text-content-body tabular-nums">
              Mensalidade {c.anoLetivo}: {brl(previa.calculo.mensalidade)}
              {previa.calculo.desconto ? ` · ${previa.calculo.desconto.nome} (${String(previa.calculo.desconto.pct).replace('.', ',')}%)` : ' · sem desconto'}
              <br />
              <strong className="text-content-strong">{previa.calculo.pagamentos}× {brl(previa.calculo.valorPagamento)}</strong> = {brl(previa.calculo.total)}
            </p>
          )}
        </div>

        {previa.acao === 'efetivar' && (
          <div className="space-y-1">
            <p className="text-su-xs font-semibold text-content-body">Vencimentos que serão criados</p>
            <p className="flex flex-wrap gap-1">
              {previa.datas.map((d) => <span key={d} className="rounded-md border border-subtle px-1.5 py-0.5 text-[11px] tabular-nums text-content-body">{dataBR(d)}</span>)}
            </p>
          </div>
        )}

        {previa.acao === 'efetivar' && previa.cancelar.length > 0 && (
          <div className="space-y-1">
            <p className="text-su-xs font-semibold text-content-body">
              {previa.cancelar.length} parcela(s) de {c.anoLetivo} do contrato atual serão canceladas (substituídas)
            </p>
            <p className="flex flex-wrap gap-1">
              {previa.cancelar.map((id) => {
                const p = parcelaPorId.get(id);
                return <span key={id} className="rounded-md border border-subtle px-1.5 py-0.5 text-[11px] tabular-nums text-content-muted line-through">{dataBR(p?.dueDate)} · {brl(Math.round(Number(p?.valuePlanned || 0) * 100))}</span>;
              })}
            </p>
          </div>
        )}

        <Lista tom="erro" itens={previa.motivos} />
        <Lista tom="aviso" itens={previa.avisos} />

        {(temPendencia || previa.pagas.length > 0) && (
          <div className="space-y-2 border-t border-subtle pt-3">
            <p className="text-su-xs font-semibold text-content-body">Negociação (só se combinado com a família)</p>
            {temPendencia && (
              <Opcao checked={opcoes.efetivarComPendencia} onChange={set('efetivarComPendencia')}>
                Efetivar mesmo com {previa.pendencia.quantidade} parcela(s) vencida(s) ({brl(previa.pendencia.valor)}). Elas continuam em aberto.
              </Opcao>
            )}
            {temPendencia && opcoes.efetivarComPendencia && descontoCondicionado && c.resposta.planoId && (campanha.descontoRenovacaoNoPrazo?.planos || []).includes(c.resposta.planoId) && (
              <Opcao checked={opcoes.manterDescontoNoPrazo} onChange={set('manterDescontoNoPrazo')}>
                Manter o desconto de renovação no prazo, mesmo sem estar em dia.
              </Opcao>
            )}
            {previa.pagas.length > 0 && (
              <Opcao checked={opcoes.pagasResolvidas} onChange={set('pagasResolvidas')}>
                Já combinei com a família o que fazer com {previa.pagas.length} parcela(s) de {c.anoLetivo} já paga(s)
                ({previa.pagas.map((p) => dataBR(p.dueDate)).join(', ')}). Elas ficam como estão.
              </Opcao>
            )}
          </div>
        )}

        {erro && <p role="alert" className={`${caixaCls} border-red-200 bg-red-50 text-red-800`}>{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-subtle pt-4">
          <button type="button" onClick={onClose} className={btnSec}>Cancelar</button>
          <button type="submit" disabled={salvando || previa.acao === 'nenhuma' || contrato === undefined} className={btnPri}>
            {salvando ? 'Gravando…' : rotulo}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/**
 * Efetivação em lote dos selecionados respondidos. Sem negociação: quem tem
 * pendência vai para "Aguardando"; quem trava (parcela já paga) fica de fora
 * e é resolvido um a um. Mostra o resultado de cada aluno no fim.
 */
export function LoteEfetivarModal({ itens, onEfetivar, onClose }) {
  const resumo = useMemo(() => resumoDoLote(itens), [itens]);
  const [rodando, setRodando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const aGravar = [...resumo.efetivar, ...resumo.aguardar];

  const executar = async () => {
    setRodando(true);
    const saida = [];
    for (const x of aGravar) {
      try {
        const previa = await onEfetivar(x.l);
        saida.push({ nome: x.l.nome, ok: true, texto: previa.acao === 'aguardar' ? 'aguardando regularização' : `efetivado · ${previa.novas.length} parcela(s)` });
      } catch (e) {
        saida.push({ nome: x.l.nome, ok: false, texto: e.message });
      }
      setResultado([...saida]);
    }
    setRodando(false);
  };

  return (
    <ModalShell icon={<ListChecks size={18} />} iconBg="bg-accent" title="Efetivar renovações" subtitle={`${itens.length} respondida(s) na seleção`} onClose={rodando ? () => {} : onClose}>
      <div className="p-5 space-y-4">
        {!resultado && (
          <>
            <ul className="space-y-1 text-su-sm text-content-body tabular-nums">
              <li><strong className="text-content-strong">{resumo.efetivar.length}</strong> efetivam agora: {resumo.parcelasNovas} parcela(s) de {itens[0]?.l.convite.anoLetivo} criadas, {resumo.canceladas} do contrato atual canceladas · {brl(resumo.receitaCentavos)} contratados</li>
              <li><strong className="text-content-strong">{resumo.aguardar.length}</strong> com parcela vencida: vão para "Aguardando regularização"</li>
              <li><strong className="text-content-strong">{resumo.travados.length}</strong> ficam de fora (resolver um a um pelo botão Efetivar da linha)</li>
            </ul>
            {resumo.travados.length > 0 && (
              <ul className={`${caixaCls} border-amber-200 bg-amber-50 text-amber-900 space-y-1`}>
                {resumo.travados.map((x) => <li key={x.l.id}><strong>{x.l.nome}:</strong> {x.previa.motivos[0]}</li>)}
              </ul>
            )}
            <p className="text-su-xs text-content-muted">Negociações (efetivar com pendência, manter desconto) só pelo botão da linha. Cada aluno é gravado separado: se um falhar, os outros seguem.</p>
          </>
        )}
        {resultado && (
          <ul className="max-h-72 overflow-y-auto space-y-1 text-su-sm">
            {resultado.map((r) => (
              <li key={r.nome} className={r.ok ? 'text-emerald-800' : 'text-red-800'}><strong>{r.nome}:</strong> {r.texto}</li>
            ))}
            {rodando && <li className="text-content-muted">Gravando…</li>}
          </ul>
        )}
        <div className="flex justify-end gap-2 border-t border-subtle pt-4">
          {resultado && !rodando ? (
            <button type="button" onClick={onClose} className={btnPri}>Fechar</button>
          ) : (
            <>
              <button type="button" onClick={onClose} disabled={rodando} className={btnSec}>Cancelar</button>
              <button type="button" onClick={executar} disabled={rodando || !aGravar.length} className={btnPri}>
                {rodando ? 'Gravando…' : `Confirmar (${aGravar.length})`}
              </button>
            </>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

/** Reabre a resposta para a família escolher de novo pelo mesmo link. */
export function ReabrirModal({ nome, onConfirmar, onClose }) {
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const confirmar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try { await onConfirmar(); onClose(); } catch (err) { setErro(err.message); } finally { setSalvando(false); }
  };
  return (
    <ModalShell icon={<RotateCcw size={18} />} iconBg="bg-accent" title="Reabrir resposta" subtitle={nome} onClose={onClose}>
      <form onSubmit={confirmar} className="p-5 space-y-4">
        <p className="text-su-sm text-content-body">
          Use quando a família quer trocar o plano, a forma ou o dia. A resposta atual vai para o histórico e o
          contrato assinado é apagado: a família responde e assina de novo pelo mesmo link.
        </p>
        {erro && <p role="alert" className={`${caixaCls} border-red-200 bg-red-50 text-red-800`}>{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-subtle pt-4">
          <button type="button" onClick={onClose} className={btnSec}>Cancelar</button>
          <button type="submit" disabled={salvando} className={btnPri}>{salvando ? 'Gravando…' : 'Reabrir'}</button>
        </div>
      </form>
    </ModalShell>
  );
}
