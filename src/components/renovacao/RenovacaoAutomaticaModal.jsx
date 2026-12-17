import { useMemo, useState } from 'react';
import { X, RefreshCw, Copy, MessageCircle, Check } from 'lucide-react';
import {
  sugestaoAutomatica, calculoAutomatico, validarEscolhaAutomatica, mensagemRenovacaoAutomatica,
} from '../../utils/renovacaoAutomatica';
import { urlWhatsApp } from '../../utils/renovacaoEnvio';

const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const selCls = 'w-full border border-strong bg-surface-card rounded-su-sm px-2 py-1.5 text-su-xs text-content-body focus:outline-none focus-visible:shadow-ring-accent';
const btnSec = 'px-3 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50 disabled:opacity-50 focus:outline-none focus-visible:shadow-ring-accent';
const btnPri = 'px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold flex items-center gap-2 hover:bg-accent-hover disabled:opacity-50 focus:outline-none focus-visible:shadow-ring-accent';

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}

function Moldura({ titulo, subtitulo, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-su-lg bg-surface-card shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-subtle p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-su-sm bg-accent p-2 text-white"><RefreshCw size={18} aria-hidden="true" /></div>
            <div>
              <h3 className="font-display font-bold text-content-strong">{titulo}</h3>
              {subtitulo && <p className="text-su-sm text-content-muted">{subtitulo}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-su-sm p-1 text-content-muted hover:bg-gr-50"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Uma família na etapa das mensagens: copiar ou abrir o WhatsApp. */
function ItemMensagem({ linha, mensagem }) {
  const [copiado, setCopiado] = useState('');
  return (
    <li className="rounded-su-sm border border-subtle p-3 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-su-sm font-semibold text-content-strong">{linha.nome}</p>
        <p className="text-su-xs text-content-muted">{linha.responsavel ? `${linha.responsavel} · ` : ''}{linha.telefone || 'sem telefone no cadastro'}</p>
      </div>
      <p className="whitespace-pre-wrap rounded-su-sm bg-gr-50 p-3 text-su-xs leading-relaxed text-content-body">{mensagem}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnSec} onClick={async () => setCopiado((await copiar(mensagem)) ? 'ok' : 'erro')}>
          {copiado === 'ok' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copiado === 'ok' ? 'Copiada!' : copiado === 'erro' ? 'Não deu para copiar' : 'Copiar mensagem'}
        </button>
        {linha.telefone && (
          <a href={urlWhatsApp(linha.telefone, mensagem)} target="_blank" rel="noopener noreferrer" className={btnSec}>
            <MessageCircle size={14} aria-hidden="true" /> Abrir no WhatsApp
          </a>
        )}
      </div>
    </li>
  );
}

/** Etapa 2 (ou direto, pela ação da linha): mensagens prontas para as famílias. */
export function MensagensRenovacao({ itens, campanha, onClose, titulo = 'Avisar as famílias' }) {
  return (
    <Moldura titulo={titulo} subtitulo={`${itens.length} aluno(s)`} onClose={onClose}>
      <div className="overflow-y-auto p-5 space-y-3">
        <p className="text-su-sm text-content-body">Envie para cada família. Dá para copiar e colar, ou abrir direto no WhatsApp do cadastro.</p>
        <ul className="space-y-3">
          {itens.map(({ linha, escolha }) => (
            <ItemMensagem key={linha.id} linha={linha} mensagem={mensagemRenovacaoAutomatica({ linha, escolha, campanha })} />
          ))}
        </ul>
      </div>
      <div className="flex justify-end border-t border-subtle p-4">
        <button type="button" className={btnPri} onClick={onClose}>Concluir</button>
      </div>
    </Moldura>
  );
}

/**
 * Confirma a renovação de quem renova sem responder o link (adultos, em geral).
 * Cada aluno vem com o plano, a forma e o dia de hoje; a secretaria troca o
 * que precisar. Depois de gravar, mostra as mensagens para as famílias.
 */
export default function RenovacaoAutomaticaModal({ linhas, campanha, onConfirmar, onClose }) {
  const [escolhas, setEscolhas] = useState(() => Object.fromEntries(linhas.map((l) => [l.id, sugestaoAutomatica(l, campanha)])));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState(false);

  const mudar = (id, campo, valor) => setEscolhas((e) => ({ ...e, [id]: { ...e[id], [campo]: campo === 'diaVencimento' ? Number(valor) : valor } }));
  const calculos = useMemo(
    () => Object.fromEntries(linhas.map((l) => [l.id, calculoAutomatico(l, campanha, escolhas[l.id].planoId)])),
    [linhas, campanha, escolhas]
  );
  const noPrazo = campanha.descontoRenovacaoNoPrazo || {};
  const itens = linhas.map((l) => ({ linha: l, escolha: escolhas[l.id] }));

  const confirmar = async () => {
    const problemas = linhas
      .map((l) => [l.nome, validarEscolhaAutomatica(escolhas[l.id], campanha)])
      .filter(([, e]) => e.length);
    if (problemas.length) return setErro(problemas.map(([n, e]) => `${n}: ${e.join(', ')}`).join(' · '));
    setSalvando(true);
    setErro('');
    try { await onConfirmar(itens); setFeito(true); } catch (e) { setErro(e.message); } finally { setSalvando(false); }
  };

  if (feito) return <MensagensRenovacao itens={itens} campanha={campanha} onClose={onClose} titulo="Renovação confirmada" />;

  return (
    <Moldura titulo="Renovação automática" subtitulo={`${linhas.length} aluno(s) · ano letivo ${campanha.anoLetivo}`} onClose={onClose}>
      <div className="overflow-y-auto p-5 space-y-4">
        <div className="rounded-su-sm border border-blue-200 bg-blue-50 p-3 text-su-sm leading-relaxed text-blue-900">
          Renova sem a família responder o link, pela cláusula 1.4 do contrato (renovação automática): não precisa de nova assinatura.
          {noPrazo.pct > 0 && (
            <> O desconto de renovação ({String(noPrazo.pct).replace('.', ',')}% no {(noPrazo.planos || []).join(', ')}) fica garantido
              {noPrazo.primeiraParcelaPagaAte ? `, desde que pague a 1ª parcela até ${dataBR(noPrazo.primeiraParcelaPagaAte)} e esteja em dia` : ''}.</>
          )}
          {' '}As parcelas de {campanha.anoLetivo} saem depois, na efetivação, como as de quem respondeu o link.
        </div>

        <div className="overflow-x-auto rounded-su-sm border border-subtle">
          <table className="w-full text-left text-su-xs">
            <thead className="bg-gr-50 text-content-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Aluno</th>
                <th className="px-2 py-2 font-semibold">Plano</th>
                <th className="px-2 py-2 font-semibold">Forma</th>
                <th className="px-2 py-2 font-semibold">Dia</th>
                <th className="px-3 py-2 font-semibold text-right">Valor {campanha.anoLetivo}</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const e = escolhas[l.id];
                const c = calculos[l.id];
                const revisar = l.convite ? l.convite.revisarValor : l.revisarValor;
                return (
                  <tr key={l.id} className="border-t border-subtle align-top">
                    <td className="px-3 py-2">
                      <p className="font-semibold text-content-strong">{l.nome}</p>
                      <p className="text-content-muted">{l.curso || 'sem curso'}{l.pagamentoAtual ? ` · hoje: ${l.pagamentoAtual.rotulo}` : ''}</p>
                      {l.pendencia.quantidade > 0 && (
                        <p className="mt-1 font-semibold text-orange-800">{l.pendencia.quantidade} parcela(s) vencida(s): sem estar em dia, perde o desconto na efetivação</p>
                      )}
                      {revisar && (
                        <p className="mt-1 font-semibold text-amber-900">
                          Valor fora da faixa regular: confira antes{l.convite ? ' (lápis "Ajustar valor" na linha)' : ' (gere o convite e use o lápis "Ajustar valor")'}
                        </p>
                      )}
                    </td>
                    <td className="px-2 py-2 min-w-[8.5rem]">
                      <select aria-label={`Plano de ${l.nome}`} className={selCls} value={e.planoId} onChange={(ev) => mudar(l.id, 'planoId', ev.target.value)}>
                        {campanha.planos.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2 min-w-[6.5rem]">
                      <select aria-label={`Forma de pagamento de ${l.nome}`} className={selCls} value={e.formaPagamento} onChange={(ev) => mudar(l.id, 'formaPagamento', ev.target.value)}>
                        {campanha.formasPagamento.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2 min-w-[4.5rem]">
                      <select aria-label={`Dia de vencimento de ${l.nome}`} className={selCls} value={e.diaVencimento} onChange={(ev) => mudar(l.id, 'diaVencimento', ev.target.value)}>
                        {campanha.diasVencimento.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {c ? (
                        <>
                          <p className="font-semibold text-content-strong">{c.pagamentos === 1 ? brl(c.valorPagamento) : `${c.pagamentos}x ${brl(c.valorPagamento)}`}</p>
                          <p className="text-content-muted">{c.desconto ? `${c.desconto.nome} (${String(c.desconto.pct).replace('.', ',')}%)` : 'sem desconto'}</p>
                        </>
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {erro && <p role="alert" className="rounded-su-sm border border-red-200 bg-red-50 px-3 py-2 text-su-sm text-red-800">{erro}</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-subtle p-4">
        <button type="button" className={btnSec} onClick={onClose}>Cancelar</button>
        <button type="button" className={btnPri} disabled={salvando} onClick={confirmar}>
          <RefreshCw size={14} aria-hidden="true" /> {salvando ? 'Confirmando…' : `Confirmar renovação (${linhas.length})`}
        </button>
      </div>
    </Moldura>
  );
}
