import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, writeBatch, arrayUnion } from 'firebase/firestore';
import { CalendarCheck, AlertTriangle, CheckCircle2, Search, Eye } from 'lucide-react';
import { db, AMBIENTE } from '../../firebase';
import { APP_ID } from '../../utils/constants';
import { useData } from '../../context/DataContext';
import { useUI } from '../../context/UIContext';
import { planejarVirada, patchDaVirada, podeAplicarVirada } from '../../utils/viradaAno';

const LOTE = 400;
const brl = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
const dataHora = (ms) => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

const botaoPrimario = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2';
const botaoSecundario = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-content-body text-su-sm font-semibold hover:bg-surface-sunken disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

const ROTULO = {
  respondida: 'Respondeu, sem efetivar', aguardando_regularizacao: 'Aguardando regularização', nao_renovara: 'Não vai renovar',
  gerada: 'Sem resposta', enviada: 'Sem resposta', aberta: 'Sem resposta', expirada: 'Convite expirado', cancelada: 'Convite cancelado', sem_convite: 'Sem convite',
};

function Numero({ rotulo, valor, detalhe, alerta }) {
  return (
    <div className="rounded-su-md border border-subtle bg-surface-card px-4 py-3">
      <p className="text-su-xs text-content-muted">{rotulo}</p>
      <p className={`mt-1 font-display text-su-lg font-bold tabular-nums leading-su-tight ${alerta ? 'text-warning-fg' : 'text-content-strong'}`}>{valor}</p>
      {detalhe && <p className="mt-0.5 text-su-xs text-content-muted">{detalhe}</p>}
    </div>
  );
}

const Mudou = ({ de, para, formato = (x) => x }) => (
  de === para || formato(de) === formato(para)
    ? <span>{formato(para)}</span>
    : <span><span className="text-content-muted line-through">{formato(de)}</span> → <strong className="text-content-strong">{formato(para)}</strong></span>
);

/**
 * Virada do ano letivo (etapa 7): o cadastro de quem renovou passa a ter o
 * contrato do ano novo (valor, parcelas, 1º vencimento), com histórico; e a
 * lista de quem não renovou, para a secretaria decidir caso a caso.
 */
export default function ViradaAno({ ano, convites = [], quem }) {
  const { students = [], payments = [] } = useData();
  const { toastMsg, setModal } = useUI();
  const [fechamento, setFechamento] = useState(undefined); // undefined = lendo; null = não gravado
  const [confirmando, setConfirmando] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    getDoc(doc(db, 'fechamentos', String(ano - 1)))
      .then((s) => setFechamento(s.exists() ? s.data() : null))
      .catch(() => setFechamento(null));
  }, [ano]);

  const plano = useMemo(() => planejarVirada({ ano, convites, students, payments }), [ano, convites, students, payments]);
  // No emulador libera antes de 01/01, para testar a gravação; em produção, só no ano novo.
  const liberado = podeAplicarVirada(ano) || Boolean(AMBIENTE.emulador);
  const porId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const verFicha = (id) => { const s = porId.get(id); if (s) setModal({ open: true, type: 'view', data: s }); };

  const naoRenovaram = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return t ? plano.naoRenovaram.filter((x) => x.nome.toLowerCase().includes(t)) : plano.naoRenovaram;
  }, [plano, busca]);

  const aplicar = async () => {
    setConfirmando(false);
    setGravando(true);
    setErro('');
    const agora = Date.now();
    try {
      for (let i = 0; i < plano.aplicar.length; i += LOTE) {
        const b = writeBatch(db);
        plano.aplicar.slice(i, i + LOTE).forEach((item) => {
          const { campos, historico } = patchDaVirada(item, { ano, por: quem || null, agora });
          b.update(doc(db, 'artifacts', APP_ID, 'public', 'data', 'students', item.studentId),
            historico ? { ...campos, historicoMensalidade: arrayUnion(historico) } : campos);
        });
        await b.commit();
      }
      toastMsg(`Cadastro de ${plano.aplicar.length} aluno(s) atualizado para ${ano}.`);
    } catch (e) {
      console.error('[ViradaAno] Erro ao gravar:', e);
      setErro(`A gravação parou no meio (${e.message}). Pode clicar de novo: quem já foi atualizado não é regravado.`);
    } finally {
      setGravando(false);
    }
  };

  const linhasRenovados = [
    ...plano.aplicar.map((x) => ({ ...x, tipo: 'aplicar' })),
    ...plano.travados.map((x) => ({ ...x, tipo: 'travado' })),
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-su-lg border border-subtle bg-surface-card p-5">
        <h3 className="flex items-center gap-2 font-display text-su-h4 font-bold text-content-strong">
          <CalendarCheck size={20} className="text-accent" aria-hidden="true" /> Virada para {ano}
        </h3>
        <p className="mt-1 max-w-3xl text-su-sm text-content-body">
          Na efetivação, as parcelas de {ano} já foram criadas, mas o cadastro de quem renovou continuou com o contrato de {ano - 1}.
          Aqui o cadastro passa a ter o contrato de {ano}: mensalidade, número de parcelas e 1º vencimento, com o valor antigo guardado no histórico.
          Parcelas e turmas não mudam. Ninguém é cancelado: quem não renovou aparece na lista abaixo para você decidir.
        </p>
        {fechamento === null && (
          <p className="mt-3 flex items-start gap-2 text-su-sm font-semibold text-warning-fg">
            <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
            O fechamento de {ano - 1} ainda não foi gravado. Grave na aba Fechamento {ano - 1} antes de mexer nas turmas.
          </p>
        )}
        {fechamento && (
          <p className="mt-3 flex items-center gap-2 text-su-sm text-success-fg">
            <CheckCircle2 size={16} aria-hidden="true" /> Fechamento de {ano - 1} gravado em {dataHora(fechamento.registradoEm)}.
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Numero rotulo="Renovaram" valor={plano.resumo.renovados} detalhe="convites efetivados" />
        <Numero rotulo="Cadastro a atualizar" valor={plano.resumo.aplicar} detalhe={`${plano.resumo.mudamValor} mudam de mensalidade`} />
        <Numero rotulo="Já atualizados" valor={plano.resumo.jaAplicados} detalhe={plano.resumo.travados ? `${plano.resumo.travados} para conferir` : 'nada travado'} alerta={plano.resumo.travados > 0} />
        <Numero rotulo="Não renovaram" valor={plano.resumo.naoRenovaram} detalhe={`${plano.resumo.semParcelasNoAno} sem parcela em ${ano}`} alerta={plano.resumo.semParcelasNoAno > 0} />
      </div>

      <section className="rounded-su-lg border border-subtle bg-surface-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-subtle px-4 py-3">
          <h4 className="flex-1 font-display text-su-sm font-bold text-content-strong">Cadastro de quem renovou</h4>
          {plano.aplicar.length > 0 && !confirmando && (
            <button type="button" className={botaoPrimario} disabled={!liberado || gravando} onClick={() => setConfirmando(true)}
              title={liberado ? undefined : `Libera em 01/01/${ano}`}>
              {gravando ? 'Gravando…' : `Atualizar cadastro de ${plano.aplicar.length} aluno(s)`}
            </button>
          )}
        </div>
        {!liberado && plano.aplicar.length > 0 && (
          <p className="border-b border-subtle bg-surface-sunken px-4 py-2 text-su-sm text-content-body">
            Libera em 01/01/{ano}. Antes disso o relatório de dezembro já sairia com as mensalidades novas.
          </p>
        )}
        {confirmando && (
          <div role="alertdialog" aria-label="Confirmar a virada" className="flex flex-wrap items-center gap-3 border-b border-subtle bg-warning-bg px-4 py-3 text-su-sm text-warning-fg">
            <p className="flex-1 min-w-[16rem]">Atualizar o cadastro de {plano.aplicar.length} aluno(s) para o contrato de {ano}? O contrato anterior fica guardado em cada aluno.</p>
            <button type="button" className={botaoSecundario} onClick={() => setConfirmando(false)}>Voltar</button>
            <button type="button" className={botaoPrimario} onClick={aplicar}>Atualizar</button>
          </div>
        )}
        {erro && <p role="alert" className="border-b border-subtle bg-danger-bg px-4 py-2 text-su-sm text-danger-fg">{erro}</p>}
        {linhasRenovados.length === 0 ? (
          <p className="px-4 py-6 text-center text-su-sm text-content-muted">
            {plano.resumo.jaAplicados ? `Todos os ${plano.resumo.jaAplicados} renovados já estão com o contrato de ${ano}.` : 'Nenhuma renovação efetivada.'}
          </p>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-su-sm">
              <thead className="sticky top-0 bg-surface-card">
                <tr className="border-b border-subtle text-left text-su-xs text-content-muted">
                  <th className="px-4 py-2 font-semibold">Aluno</th>
                  <th className="px-4 py-2 font-semibold">Mensalidade</th>
                  <th className="px-4 py-2 font-semibold">Parcelas</th>
                  <th className="px-4 py-2 font-semibold">1º vencimento</th>
                </tr>
              </thead>
              <tbody>
                {linhasRenovados.map((x) => (
                  <tr key={x.studentId} className="border-b border-subtle last:border-0 text-content-body">
                    <td className="px-4 py-2 font-semibold text-content-strong">{x.nome || '—'}</td>
                    {x.tipo === 'travado' ? (
                      <td colSpan={3} className="px-4 py-2 text-warning-fg">{x.motivo}</td>
                    ) : (
                      <>
                        <td className="px-4 py-2 tabular-nums"><Mudou de={x.antes.fee} para={x.depois.fee} formato={brl} /></td>
                        <td className="px-4 py-2 tabular-nums"><Mudou de={x.antes.installments} para={x.depois.installments} formato={(n) => (n ? `${n}x` : '—')} /></td>
                        <td className="px-4 py-2 tabular-nums"><Mudou de={x.antes.dueDate} para={x.depois.dueDate} formato={dataBR} /></td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-su-lg border border-subtle bg-surface-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-subtle px-4 py-3">
          <h4 className="flex-1 font-display text-su-sm font-bold text-content-strong">Ativos que não renovaram ({plano.naoRenovaram.length})</h4>
          <label className="relative">
            <span className="sr-only">Buscar aluno</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-faint" aria-hidden="true" />
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar aluno"
              className="rounded-su-sm border border-strong bg-surface-card py-2 pl-9 pr-3 text-su-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
          </label>
        </div>
        <p className="border-b border-subtle px-4 py-2 text-su-xs text-content-muted">
          Com parcelas em {ano}: o contrato antigo continua (comum nos adultos). Sem parcelas em {ano}: confirme com a família e, se não voltar, cancele a matrícula pela tela de Alunos.
        </p>
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-su-sm">
            <thead className="sticky top-0 bg-surface-card">
              <tr className="border-b border-subtle text-left text-su-xs text-content-muted">
                <th className="px-4 py-2 font-semibold">Aluno</th>
                <th className="px-4 py-2 font-semibold">Curso</th>
                <th className="px-4 py-2 font-semibold">Renovação</th>
                <th className="px-4 py-2 font-semibold">Parcelas em {ano}</th>
                <th className="px-4 py-2"><span className="sr-only">Ficha</span></th>
              </tr>
            </thead>
            <tbody>
              {naoRenovaram.map((x) => {
                const total = x.abertasNoAno + x.pagasNoAno;
                return (
                  <tr key={x.studentId} className="border-b border-subtle last:border-0 text-content-body">
                    <td className="px-4 py-2 font-semibold text-content-strong">{x.nome || '—'}</td>
                    <td className="px-4 py-2">{x.curso || '—'}</td>
                    <td className="px-4 py-2">{ROTULO[x.situacao] || x.situacao}</td>
                    <td className={`px-4 py-2 tabular-nums ${total ? '' : 'font-semibold text-warning-fg'}`}>
                      {total ? [x.abertasNoAno && `${x.abertasNoAno} em aberto`, x.pagasNoAno && `${x.pagasNoAno} paga(s)`].filter(Boolean).join(' · ') : 'Nenhuma'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button type="button" onClick={() => verFicha(x.studentId)} className="inline-flex items-center gap-1 rounded-su-sm px-2 py-1 text-su-xs font-semibold text-accent hover:bg-surface-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                        <Eye size={14} aria-hidden="true" /> Ver ficha
                      </button>
                    </td>
                  </tr>
                );
              })}
              {naoRenovaram.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-content-muted">{busca ? 'Ninguém com esse nome.' : 'Todos os ativos renovaram.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
