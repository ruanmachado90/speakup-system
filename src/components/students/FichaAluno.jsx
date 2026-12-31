import { useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import {
  X, Printer, FileSignature, Link2, Award, Pencil, User, Users, MapPin, BookOpen, Wallet, History,
  CheckCircle2, Clock, AlertTriangle, ArrowRight,
} from 'lucide-react';
import { db } from '../../firebase';
import { APP_ID } from '../../utils/constants';
import { DataContext } from '../../context/DataContext';
import { useUI } from '../../context/UIContext';
import { formatDate } from '../../utils/formatters';
import { seloDoContrato } from '../../utils/contratoParcela';
import { resumoFinanceiro, parcelasDoAno, situacaoParcela, idade, iniciais } from '../../utils/fichaResumo';
import { paraISODia } from '../../utils/matricula';
import { textoAbatimento } from '../../utils/precoCurso';
import FamiliaAluno from './FamiliaAluno';

const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const referencia = (p) => {
  const m = Number(p.month);
  return m >= 1 && m <= 12 ? `${MESES[m - 1]}/${p.year}` : [p.month, p.year].filter(Boolean).join('/') || '—';
};
const diaDe = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? Number(v.slice(8, 10)) : null);

const botaoPrimario = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2';
const botaoSecundario = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-su-sm border border-strong bg-surface-card text-content-body text-su-sm font-semibold hover:bg-surface-sunken disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

const ESTILO_SITUACAO = {
  Pago: 'bg-success-bg text-success-fg',
  Pendente: 'bg-warning-bg text-warning-fg',
  Vencido: 'bg-danger-bg text-danger-fg',
  Cancelado: 'bg-surface-sunken text-content-muted',
};
const ESTILO_STATUS_ALUNO = {
  ativo: 'bg-success-bg text-success-fg',
  cancelado: 'bg-surface-sunken text-content-muted',
};

const Selo = ({ className, children }) => (
  <span className={`inline-flex items-center rounded-pill px-2.5 py-0.5 text-su-xs font-semibold whitespace-nowrap ${className}`}>{children}</span>
);

function Secao({ icone, titulo, acao, children, className = '' }) {
  const Icone = icone;
  return (
    <section className={`rounded-su-lg border border-subtle bg-surface-card p-4 ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <Icone size={16} className="text-content-muted" aria-hidden="true" />
        <h4 className="font-display text-su-sm font-bold text-content-strong">{titulo}</h4>
        {acao && <div className="ml-auto">{acao}</div>}
      </div>
      {children}
    </section>
  );
}

/** Pares rótulo/valor; valor vazio vira "—" apagado. */
function Campos({ itens }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      {itens.filter(Boolean).map(([rotulo, valor, largo]) => (
        <div key={rotulo} className={largo ? 'sm:col-span-2' : ''}>
          <dt className="text-su-xs text-content-muted">{rotulo}</dt>
          <dd className={`mt-0.5 text-su-sm break-words ${valor ? 'text-content-strong' : 'text-content-faint'}`}>{valor || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

function Numero({ rotulo, valor, detalhe, tom = 'neutro' }) {
  const cor = { neutro: 'text-content-strong', alerta: 'text-danger-fg', ok: 'text-success-fg' }[tom];
  return (
    <div className="rounded-su-md border border-subtle bg-surface-card px-4 py-3">
      <p className="text-su-xs text-content-muted">{rotulo}</p>
      <p className={`mt-1 font-display text-su-lg font-bold tabular-nums leading-su-tight ${cor}`}>{valor}</p>
      {detalhe && <p className="mt-0.5 text-su-xs text-content-muted">{detalhe}</p>}
    </div>
  );
}

const RENOVACAO = {
  efetivada: 'Renovou', respondida: 'Respondeu', aguardando_regularizacao: 'Aguardando regularização', nao_renovara: 'Não renovou',
  expirada: 'Não respondeu', gerada: 'Não respondeu', enviada: 'Não respondeu', aberta: 'Não respondeu', cancelada: 'Cancelada', sem_convite: 'Sem convite',
};

/** Anos fechados (historicoAnual, etapa 6), do mais recente ao mais antigo. */
function HistoricoAnual({ historico }) {
  const anos = Object.values(historico || {}).filter((h) => h?.ano).sort((a, b) => b.ano - a.ano);
  if (!anos.length) return null;
  return (
    <Secao icone={History} titulo="Histórico">
      <ul className="space-y-3">
        {anos.map((h) => (
          <li key={h.ano} className="rounded-su-md border border-subtle p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-su-base font-bold tabular-nums text-content-strong">{h.ano}</span>
              <Selo className={h.situacao === 'cancelou' ? 'bg-surface-sunken text-content-muted' : 'bg-success-bg text-success-fg'}>{h.situacao === 'cancelou' ? 'Cancelou' : 'Concluiu'}</Selo>
              <span className="ml-auto text-su-xs text-content-muted">Renovação {h.ano + 1}: {RENOVACAO[h.renovacao] || h.renovacao}</span>
            </div>
            <div className="mt-3"><Campos itens={[
              ['Turma', (h.turmas || []).map((t) => [t.nome, t.professor && `Prof. ${t.professor}`, t.book !== '' && t.book != null && `Book ${t.book}`, t.nivel].filter(Boolean).join(' · ')).join(' | ') || 'Sem turma', true],
              ['Frequência', h.frequencia ? `${h.frequencia.percentual}% (${h.frequencia.presencas} de ${h.frequencia.aulasDadas} aulas)` : ''],
              ['Notas', Object.entries(h.notas || {}).sort().map(([s, n]) => `${s.slice(-1)}º sem.: ${n.media} (${n.conceito})`).join(' · ')],
              ['Mensalidade', h.mensalidadeCentavos ? brl(h.mensalidadeCentavos / 100) : ''],
              ['Parcelas', h.financeiro?.parcelas ? `${h.financeiro.pagas} de ${h.financeiro.parcelas} pagas${h.financeiro.emAberto ? ` · ${h.financeiro.emAberto} em aberto (${brl(h.financeiro.valorEmAbertoCentavos / 100)})` : ''}` : ''],
              (h.certificados || []).length ? ['Certificados', h.certificados.join(', '), true] : null,
            ]} /></div>
          </li>
        ))}
      </ul>
    </Secao>
  );
}

function useContrato(aluno) {
  const [contrato, setContrato] = useState('loading');
  useEffect(() => {
    if (!aluno?.id) return undefined;
    let vivo = true;
    getDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'contratos', aluno.id))
      .then((snap) => { if (vivo) setContrato(snap.exists() ? { assinado: true, ...snap.data() } : { assinado: false, enviadoEm: aluno.contratoEnviadoEm || null }); })
      .catch(() => { if (vivo) setContrato({ assinado: false, enviadoEm: null }); });
    return () => { vivo = false; };
  }, [aluno?.id, aluno?.contratoEnviadoEm]);
  return [contrato, setContrato];
}

/**
 * Ficha do aluno (modal). Abre com uma cópia do aluno vinda da lista; os dados
 * vivos (família, parcelas, edição) vêm do DataContext.
 */
export default function FichaAluno({ aluno: inicial, onClose, onImprimir, onCertificado, onVerTurma }) {
  const { students = [], payments = [], professores = [] } = useContext(DataContext) || {};
  const { toastMsg, setModal } = useUI();
  const navigate = useNavigate();
  const aluno = { ...inicial, ...(students.find((s) => s.id === inicial?.id) || {}), turmaInfo: inicial?.turmaInfo };
  const [contrato, setContrato] = useContrato(aluno);

  const parcelas = useMemo(() => payments.filter((p) => p.studentId === aluno.id), [payments, aluno.id]);
  const resumo = useMemo(() => resumoFinanceiro(parcelas), [parcelas]);
  const [ano, setAno] = useState(null);
  const anoAtivo = ano ?? resumo.anoPadrao;
  const doAno = useMemo(() => parcelasDoAno(parcelas, anoAtivo), [parcelas, anoAtivo]);
  const hojeYMD = paraISODia(new Date());

  useEffect(() => {
    const fechar = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [onClose]);

  const professor = professores.find((p) => p.id === aluno.professorId)?.nome || aluno.teacher;
  const turma = aluno.turmaInfo;
  const anos = idade(aluno.dataNascimento);
  const diaVenc = diaDe(aluno.dueDate) ?? diaDe(resumo.proxima?.dueDate);
  const status = String(aluno.status || '').toLowerCase();

  const copiarLinkContrato = async () => {
    const link = `${window.location.origin}/contrato/${aluno.id}`;
    try { await navigator.clipboard.writeText(link); toastMsg('Link do contrato copiado!'); } catch { toastMsg('Não foi possível copiar o link.'); }
    const enviadoEm = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'students', aluno.id), { contratoEnviadoEm: enviadoEm });
      setContrato((prev) => (prev?.assinado ? prev : { assinado: false, enviadoEm }));
    } catch (e) {
      console.error('[FichaAluno] Erro ao registrar envio do contrato:', e);
      toastMsg('Erro ao salvar data de envio do contrato.');
    }
  };

  const contratoInfo = contrato === 'loading'
    ? { valor: '…', detalhe: 'Verificando', tom: 'neutro', icone: Clock }
    : contrato.assinado
      ? { valor: 'Assinado', detalhe: [contrato.timestamp, contrato.nome].filter(Boolean).join(' · '), tom: 'ok', icone: CheckCircle2 }
      : contrato.enviadoEm
        ? { valor: 'Aguardando', detalhe: `Link enviado em ${new Date(contrato.enviadoEm).toLocaleDateString('pt-BR')}`, tom: 'neutro', icone: Clock }
        : { valor: 'Não enviado', detalhe: 'Copie o link para o responsável', tom: 'neutro', icone: FileSignature };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Ficha de ${aluno.name || 'aluno'}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-su-xl bg-surface-page shadow-drawer sm:max-w-5xl sm:rounded-su-xl"
      >
        {/* Cabeçalho */}
        <header className="flex items-start gap-4 border-b border-subtle bg-surface-card px-5 py-4 sm:px-6">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-pill bg-info-bg font-display text-su-base font-bold text-info-fg" aria-hidden="true">
            {iniciais(aluno.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-su-h4 font-bold leading-su-snug text-content-strong">{aluno.name || 'Aluno sem nome'}</h3>
              {status && <Selo className={ESTILO_STATUS_ALUNO[status] || 'bg-info-bg text-info-fg'}>{status.charAt(0).toUpperCase() + status.slice(1)}</Selo>}
            </div>
            <p className="mt-0.5 text-su-sm text-content-muted">
              {[aluno.course, turma?.nome || turma?.name, professor && `Prof. ${professor}`].filter(Boolean).join(' · ') || 'Sem curso definido'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="-m-1 rounded-su-xs p-1 text-content-muted hover:text-content-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" aria-label="Fechar">
            <X size={20} />
          </button>
        </header>

        {/* Corpo */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Mensalidade" valor={brl(aluno.fee)} detalhe={[textoAbatimento(aluno), diaVenc && `Vence dia ${diaVenc}`, `${aluno.installments || 12} parcelas`].filter(Boolean).join(' · ')} />
            <Numero
              rotulo="Próximo vencimento"
              valor={resumo.proxima ? formatDate(resumo.proxima.dueDate) : '—'}
              detalhe={resumo.proxima ? brl(resumo.proxima.valuePlanned) : 'Nenhuma parcela a vencer'}
            />
            <Numero
              rotulo="Em atraso"
              valor={resumo.vencidas ? brl(resumo.valorVencido) : 'Em dia'}
              detalhe={resumo.vencidas ? `${resumo.vencidas} parcela${resumo.vencidas > 1 ? 's' : ''} vencida${resumo.vencidas > 1 ? 's' : ''}` : `${resumo.pagas} paga${resumo.pagas === 1 ? '' : 's'}`}
              tom={resumo.vencidas ? 'alerta' : 'ok'}
            />
            <Numero rotulo="Contrato" valor={contratoInfo.valor} detalhe={contratoInfo.detalhe} tom={contratoInfo.tom} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Secao icone={User} titulo="Aluno">
              <Campos itens={[
                ['CPF', aluno.cpf],
                ['Nascimento', aluno.dataNascimento ? `${formatDate(aluno.dataNascimento)}${anos != null ? ` · ${anos} anos` : ''}` : ''],
                ['Celular', aluno.contact],
                ['E-mail', aluno.email],
              ]} />
            </Secao>

            <Secao icone={Users} titulo="Responsável financeiro">
              {String(aluno.responsibleName || '').trim() ? (
                <Campos itens={[
                  ['Nome', aluno.responsibleName, true],
                  ['CPF', aluno.responsibleCpf],
                  ['Celular', aluno.responsibleContact],
                  ['E-mail', aluno.responsibleEmail, true],
                ]} />
              ) : (
                <p className="text-su-sm text-content-muted">O próprio aluno é o responsável (sem responsável cadastrado).</p>
              )}
            </Secao>

            <Secao icone={BookOpen} titulo="Curso">
              <Campos itens={[
                ['Curso', aluno.course],
                ['Material', aluno.book],
                ['Professor(a)', professor],
                ['Início das aulas', aluno.startDate ? formatDate(aluno.startDate) : ''],
                ['Turma', turma ? [turma.nome || turma.name, turma.horario].filter(Boolean).join(' · ') : 'Nenhuma turma atribuída', true],
              ]} />
              {turma && (
                <button type="button" onClick={onVerTurma} className="mt-3 inline-flex items-center gap-1 text-su-sm font-semibold text-accent hover:underline">
                  Ver turma <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </Secao>

            <Secao icone={MapPin} titulo="Endereço">
              {aluno.address ? (
                <Campos itens={[['Endereço', aluno.address, true], ['CEP', aluno.cep]]} />
              ) : (
                <p className="flex items-start gap-2 text-su-sm text-warning-fg">
                  <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                  Sem endereço. Complete pelo Editar: o CEP preenche a rua e o bairro.
                </p>
              )}
            </Secao>
          </div>

          <FamiliaAluno aluno={aluno} />

          <HistoricoAnual historico={aluno.historicoAnual} />

          <Secao
            icone={Wallet}
            titulo="Parcelas"
            acao={resumo.anos.length > 1 && (
              <div role="tablist" aria-label="Ano das parcelas" className="inline-flex rounded-su-sm border border-subtle bg-surface-sunken p-0.5">
                {resumo.anos.map((a) => (
                  <button
                    key={a}
                    type="button"
                    role="tab"
                    aria-selected={a === anoAtivo}
                    onClick={() => setAno(a)}
                    className={`rounded-su-xs px-3 py-1 text-su-xs font-semibold tabular-nums transition-colors ${a === anoAtivo ? 'bg-accent text-white' : 'text-content-body hover:text-content-strong'}`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
          >
            {doAno.length ? (
              <div className="-mx-4 overflow-x-auto">
                <table className="w-full text-su-sm">
                  <thead>
                    <tr className="border-b border-subtle text-left text-su-xs text-content-muted">
                      <th className="px-4 py-2 font-semibold">Nº</th>
                      <th className="px-4 py-2 font-semibold">Referência</th>
                      <th className="px-4 py-2 font-semibold">Vencimento</th>
                      <th className="px-4 py-2 text-right font-semibold">Valor</th>
                      <th className="px-4 py-2 font-semibold">Pago em</th>
                      <th className="px-4 py-2 font-semibold">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doAno.map((p) => {
                      const s = situacaoParcela(p, hojeYMD);
                      const selo = seloDoContrato(p);
                      const apagada = s === 'Cancelado';
                      return (
                        <tr key={p.id} className={`border-b border-subtle last:border-0 ${apagada ? 'text-content-faint' : 'text-content-body'}`}>
                          <td className="px-4 py-2 tabular-nums">{p.installmentNum ?? '—'}</td>
                          <td className="px-4 py-2">
                            <span className={apagada ? 'line-through' : ''}>{referencia(p)}</span>
                            {selo && !apagada && <span className="ml-2 rounded-su-xs border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-su-2xs font-semibold text-blue-800">{selo}</span>}
                          </td>
                          <td className="px-4 py-2 tabular-nums">{p.dueDate ? formatDate(p.dueDate) : '—'}</td>
                          <td className="px-4 py-2 text-right tabular-nums">{brl(p.valuePlanned)}</td>
                          <td className="px-4 py-2 tabular-nums">{p.paymentDate ? formatDate(p.paymentDate) : '—'}</td>
                          <td className="px-4 py-2">
                            <Selo className={ESTILO_SITUACAO[s]}>{s}</Selo>
                            {apagada && p.cancelReason && <span className="ml-2 text-su-xs">{p.cancelReason}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-su-sm text-content-muted">Nenhuma parcela registrada.</p>
            )}
          </Secao>
        </div>

        {/* Rodapé */}
        <footer className="flex flex-wrap items-center gap-2 border-t border-subtle bg-surface-card px-5 py-3 sm:px-6">
          <button type="button" className={botaoSecundario} title="Editar" aria-label="Editar" onClick={() => setModal({ open: true, type: 'student', data: students.find((s) => s.id === aluno.id) || inicial })}>
            <Pencil size={16} aria-hidden="true" /><span className="hidden sm:inline">Editar</span>
          </button>
          <button type="button" className={botaoSecundario} title="Gerar contrato" aria-label="Gerar contrato" onClick={() => navigate(`/contrato/${aluno.id}`)}>
            <FileSignature size={16} aria-hidden="true" /><span className="hidden sm:inline">Gerar contrato</span>
          </button>
          <button type="button" className={botaoSecundario} title="Copiar link do contrato" aria-label="Copiar link do contrato" onClick={copiarLinkContrato}>
            <Link2 size={16} aria-hidden="true" /><span className="hidden sm:inline">Copiar link do contrato</span>
          </button>
          <button type="button" className={botaoSecundario} title="Emitir certificado" aria-label="Emitir certificado" onClick={onCertificado}>
            <Award size={16} aria-hidden="true" /><span className="hidden sm:inline">Emitir certificado</span>
          </button>
          <div className="ml-auto flex gap-2">
            <button type="button" className={`${botaoSecundario} hidden sm:inline-flex`} onClick={onClose}>Fechar</button>
            <button type="button" className={botaoPrimario} onClick={onImprimir}>
              <Printer size={16} aria-hidden="true" /> Imprimir ficha
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
