import { useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where, writeBatch, arrayUnion } from 'firebase/firestore';
import { Archive, RefreshCw, CheckCircle2, AlertTriangle, Clock, Search } from 'lucide-react';
import { db } from '../../firebase';
import { APP_ID } from '../../utils/constants';
import { useData } from '../../context/DataContext';
import { useUI } from '../../context/UIContext';
import { montarFechamento } from '../../utils/fechamentoAno';
import { paraISODia } from '../../utils/matricula';

const LOTE = 400;
const SEM_RESPOSTA = ['gerada', 'enviada', 'aberta'];
const lerColecao = async (q) => (await getDocs(q)).docs.map((d) => ({ id: d.id, ...d.data() }));
const pct = (n) => (n == null ? '—' : `${n}%`);
const dataHora = (ms) => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

const botaoPrimario = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-su-sm bg-accent text-white text-su-sm font-semibold hover:bg-accent-hover disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2';
const botaoSecundario = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-content-body text-su-sm font-semibold hover:bg-surface-sunken disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

const ROTULO_RENOVACAO = {
  efetivada: 'Renovou', respondida: 'Respondeu', aguardando_regularizacao: 'Aguardando', nao_renovara: 'Não renova',
  gerada: 'Sem resposta', enviada: 'Sem resposta', aberta: 'Sem resposta', expirada: 'Expirado', cancelada: 'Cancelado', sem_convite: 'Sem convite',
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

/**
 * Fechamento do ano letivo (etapa 6): prévia e gravação da foto das turmas e
 * do historicoAnual dos alunos, antes de qualquer turma mudar para o ano
 * seguinte. Também encerra os convites de renovação sem resposta.
 */
export default function FechamentoAno({ ano, convites = [], quem }) {
  const { students = [], payments = [], professores = [] } = useData();
  const { toastMsg } = useUI();
  const [fonte, setFonte] = useState(null); // dados lidos para a prévia
  const [estado, setEstado] = useState('inicio'); // inicio | lendo | pronto | gravando | erro
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [expirando, setExpirando] = useState(false);

  const refMarca = doc(db, 'fechamentos', String(ano));

  const carregar = async () => {
    setEstado('lendo');
    setErro('');
    try {
      const semestres = [`${ano}-1`, `${ano}-2`];
      const [turmas, aulas, avaliacoes, grades, certificados, marca] = await Promise.all([
        lerColecao(collection(db, 'turmas')),
        lerColecao(query(collection(db, 'aulas'), where('data', '>=', `${ano}-01-01`), where('data', '<=', `${ano}-12-31`))),
        lerColecao(query(collection(db, 'avaliacoes'), where('semestre', 'in', semestres))),
        lerColecao(query(collection(db, 'grades'), where('semestre', 'in', semestres))),
        lerColecao(collection(db, 'artifacts', APP_ID, 'public', 'data', 'certificados')),
        getDoc(refMarca),
      ]);
      setFonte({ turmas, aulas, avaliacoes, grades, certificados, marca: marca.exists() ? marca.data() : null });
      setEstado('pronto');
    } catch (e) {
      console.error('[FechamentoAno] Erro ao ler os dados:', e);
      setErro(e.message);
      setEstado('erro');
    }
  };

  const plano = useMemo(() => (fonte
    ? montarFechamento({ ...fonte, students, payments, professores, convites, ano, hojeYMD: paraISODia(new Date()) })
    : null), [fonte, students, payments, professores, convites, ano]);

  const alunosFiltrados = useMemo(() => {
    if (!plano) return [];
    const t = busca.trim().toLowerCase();
    return t ? plano.alunos.filter((a) => a.nome.toLowerCase().includes(t)) : plano.alunos;
  }, [plano, busca]);

  const semResposta = convites.filter((c) => SEM_RESPOSTA.includes(c.status));

  const gravar = async () => {
    setConfirmando(false);
    setEstado('gravando');
    const carimbo = { registradoEm: Date.now(), registradoPor: quem || null };
    const ops = [
      ...plano.turmas.map((t) => (b) => b.set(doc(db, 'turmas-historico', t.id), { ...t.foto, ...carimbo })),
      ...plano.alunos.map((a) => (b) => b.update(doc(db, 'artifacts', APP_ID, 'public', 'data', 'students', a.id), { [`historicoAnual.${ano}`]: { ...a.historico, ...carimbo } })),
    ];
    try {
      for (let i = 0; i < ops.length; i += LOTE) {
        const b = writeBatch(db);
        ops.slice(i, i + LOTE).forEach((op) => op(b));
        await b.commit();
      }
      const b = writeBatch(db);
      b.set(refMarca, { ano, ...carimbo, resumo: plano.resumo });
      await b.commit();
      setFonte((f) => ({ ...f, marca: { ano, ...carimbo, resumo: plano.resumo } }));
      setEstado('pronto');
      toastMsg(`Fechamento de ${ano} gravado: ${plano.resumo.turmas} turmas e ${plano.resumo.alunos} alunos.`);
    } catch (e) {
      console.error('[FechamentoAno] Erro ao gravar:', e);
      setErro(`A gravação parou no meio (${e.message}). Pode gravar de novo: o que já foi gravado é substituído, nada duplica.`);
      setEstado('erro');
    }
  };

  const expirar = async () => {
    setExpirando(false);
    const em = Date.now();
    try {
      for (let i = 0; i < semResposta.length; i += LOTE) {
        const b = writeBatch(db);
        semResposta.slice(i, i + LOTE).forEach((c) => b.update(doc(db, 'artifacts', APP_ID, 'public', 'data', 'renovacoes', c.codigo), {
          status: 'expirada',
          historico: arrayUnion({ evento: 'expirada', de: c.status, em, por: quem || null }),
        }));
        await b.commit();
      }
      toastMsg(`${semResposta.length} convite(s) sem resposta marcados como expirados.`);
    } catch (e) {
      console.error('[FechamentoAno] Erro ao expirar convites:', e);
      toastMsg(`Não foi possível encerrar os convites: ${e.message}`);
    }
  };

  const marca = fonte?.marca;

  return (
    <div className="space-y-5">
      <section className="rounded-su-lg border border-subtle bg-surface-card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 font-display text-su-h4 font-bold text-content-strong">
              <Archive size={20} className="text-accent" aria-hidden="true" /> Fechamento do ano letivo {ano}
            </h3>
            <p className="mt-1 max-w-3xl text-su-sm text-content-body">
              Guarda uma foto de {ano} antes de as turmas mudarem para {ano + 1}: turma, book, nível, professor, alunos e frequência
              de cada turma, e na ficha de cada aluno as turmas, frequência, notas, parcelas, certificados e a resposta da renovação.
              Nada do que já existe é alterado: aulas, notas e parcelas continuam onde estão.
            </p>
            <p className="mt-2 flex items-start gap-2 text-su-sm font-semibold text-warning-fg">
              <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
              Grave antes de mexer em qualquer turma para {ano + 1}. Depois que a turma muda, a foto de {ano} sai errada.
            </p>
          </div>
          <button type="button" className={plano ? botaoSecundario : botaoPrimario} onClick={carregar} disabled={estado === 'lendo' || estado === 'gravando'}>
            <RefreshCw size={16} className={estado === 'lendo' ? 'animate-spin' : ''} aria-hidden="true" />
            {plano ? 'Ler de novo' : 'Ver prévia'}
          </button>
        </div>

        {marca && (
          <p className="mt-4 flex items-center gap-2 rounded-su-sm border border-success bg-success-bg px-3 py-2 text-su-sm text-success-fg">
            <CheckCircle2 size={16} aria-hidden="true" />
            Já gravado em {dataHora(marca.registradoEm)}{marca.registradoPor ? ` por ${marca.registradoPor}` : ''}
            {' '}({marca.resumo?.turmas} turmas, {marca.resumo?.alunos} alunos).
          </p>
        )}
        {estado === 'erro' && <p role="alert" className="mt-4 rounded-su-sm border border-danger bg-danger-bg px-3 py-2 text-su-sm text-danger-fg">{erro}</p>}
      </section>

      {plano && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Numero rotulo="Turmas" valor={plano.resumo.turmas} detalhe={plano.resumo.turmasSemAula ? `${plano.resumo.turmasSemAula} sem aula registrada em ${ano}` : `${plano.resumo.aulas} aulas registradas`} alerta={plano.resumo.turmasSemAula > 0} />
            <Numero rotulo="Alunos no ano" valor={plano.resumo.alunos} detalhe={`${plano.resumo.concluiram} concluíram · ${plano.resumo.cancelaram} cancelaram`} />
            <Numero rotulo="Com frequência / nota" valor={`${plano.resumo.comFrequencia} / ${plano.resumo.comNota}`} detalhe={`${plano.resumo.comCertificado} com certificado em ${ano}`} />
            <Numero rotulo="Sem turma" valor={plano.resumo.semTurma} detalhe={`${plano.resumo.comParcelaEmAberto} com parcela de ${ano} em aberto`} alerta={plano.resumo.semTurma > 0} />
          </div>

          <section className="rounded-su-lg border border-subtle bg-surface-card">
            <h4 className="border-b border-subtle px-4 py-3 font-display text-su-sm font-bold text-content-strong">Turmas ({plano.turmas.length})</h4>
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-su-sm">
                <thead className="sticky top-0 bg-surface-card">
                  <tr className="border-b border-subtle text-left text-su-xs text-content-muted">
                    <th className="px-4 py-2 font-semibold">Turma</th>
                    <th className="px-4 py-2 font-semibold">Professor(a)</th>
                    <th className="px-4 py-2 font-semibold">Book · nível</th>
                    <th className="px-4 py-2 text-right font-semibold">Alunos</th>
                    <th className="px-4 py-2 text-right font-semibold">Aulas</th>
                    <th className="px-4 py-2 text-right font-semibold">Frequência</th>
                  </tr>
                </thead>
                <tbody>
                  {plano.turmas.map(({ id, foto }) => (
                    <tr key={id} className="border-b border-subtle last:border-0 text-content-body">
                      <td className="px-4 py-2 font-semibold text-content-strong">{foto.nome || '—'}</td>
                      <td className="px-4 py-2">{foto.professor || '—'}</td>
                      <td className="px-4 py-2">{[foto.book, foto.nivel].filter((x) => x !== '' && x != null).join(' · ') || '—'}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{foto.alunos.length}</td>
                      <td className={`px-4 py-2 text-right tabular-nums ${foto.aulasDadas ? '' : 'text-warning-fg'}`}>{foto.aulasDadas}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{pct(foto.frequenciaMedia)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-su-lg border border-subtle bg-surface-card">
            <div className="flex flex-wrap items-center gap-3 border-b border-subtle px-4 py-3">
              <h4 className="font-display text-su-sm font-bold text-content-strong">Alunos ({plano.alunos.length})</h4>
              <label className="relative ml-auto">
                <span className="sr-only">Buscar aluno</span>
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-content-muted" aria-hidden="true" />
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar aluno"
                  className="w-56 rounded-su-sm border border-strong bg-surface-card py-1.5 pl-8 pr-3 text-su-sm focus:outline-none focus:ring-2 focus:ring-accent" />
              </label>
            </div>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-su-sm">
                <thead className="sticky top-0 bg-surface-card">
                  <tr className="border-b border-subtle text-left text-su-xs text-content-muted">
                    <th className="px-4 py-2 font-semibold">Aluno</th>
                    <th className="px-4 py-2 font-semibold">Turma</th>
                    <th className="px-4 py-2 text-right font-semibold">Frequência</th>
                    <th className="px-4 py-2 font-semibold">Notas</th>
                    <th className="px-4 py-2 font-semibold">Parcelas {ano}</th>
                    <th className="px-4 py-2 font-semibold">Situação</th>
                    <th className="px-4 py-2 font-semibold">Renovação</th>
                  </tr>
                </thead>
                <tbody>
                  {alunosFiltrados.map(({ id, nome, historico: h }) => (
                    <tr key={id} className="border-b border-subtle last:border-0 text-content-body">
                      <td className="px-4 py-2 font-semibold text-content-strong">{nome}</td>
                      <td className={`px-4 py-2 ${h.turmas.length ? '' : 'text-warning-fg'}`}>{h.turmas.map((t) => t.nome).join(', ') || 'Sem turma'}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{pct(h.frequencia?.percentual)}</td>
                      <td className="px-4 py-2 tabular-nums">{Object.entries(h.notas).map(([s, n]) => `${s.slice(-1)}º: ${n.media} (${n.conceito})`).join(' · ') || '—'}</td>
                      <td className="px-4 py-2 tabular-nums">{h.financeiro.parcelas ? `${h.financeiro.pagas}/${h.financeiro.parcelas} pagas` : '—'}{h.financeiro.emAberto ? <span className="text-danger-fg"> · {h.financeiro.emAberto} em aberto</span> : null}</td>
                      <td className="px-4 py-2">{h.situacao === 'cancelou' ? 'Cancelou' : 'Concluiu'}</td>
                      <td className="px-4 py-2">{ROTULO_RENOVACAO[h.renovacao] || h.renovacao}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 rounded-su-lg border border-subtle bg-surface-card px-4 py-3">
            {confirmando ? (
              <>
                <p className="mr-auto text-su-sm text-content-body">
                  {marca ? `Já existe um fechamento de ${ano}. Gravar de novo substitui a foto anterior pela de agora. ` : ''}
                  Confirma gravar {plano.resumo.turmas} turmas e {plano.resumo.alunos} alunos?
                </p>
                <button type="button" className={botaoSecundario} onClick={() => setConfirmando(false)}>Cancelar</button>
                <button type="button" className={botaoPrimario} onClick={gravar}>Confirmar gravação</button>
              </>
            ) : (
              <button type="button" className={botaoPrimario} disabled={estado === 'gravando'} onClick={() => setConfirmando(true)}>
                <Archive size={16} aria-hidden="true" /> {estado === 'gravando' ? 'Gravando…' : marca ? `Gravar de novo o fechamento de ${ano}` : `Gravar fechamento de ${ano}`}
              </button>
            )}
          </div>
        </>
      )}

      <section className="rounded-su-lg border border-subtle bg-surface-card p-5">
        <h4 className="flex items-center gap-2 font-display text-su-sm font-bold text-content-strong">
          <Clock size={16} className="text-content-muted" aria-hidden="true" /> Convites de renovação sem resposta
        </h4>
        <p className="mt-1 max-w-3xl text-su-sm text-content-body">
          {semResposta.length
            ? `${semResposta.length} convite(s) foram gerados ou enviados e não tiveram resposta. Marcar como expirados tira esses alunos da contagem de pendentes; o link deixa de valer. Quem ainda quiser renovar recebe um convite novo.`
            : 'Nenhum convite sem resposta.'}
        </p>
        {semResposta.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {expirando ? (
              <>
                <span className="text-su-sm text-content-body">Confirma marcar {semResposta.length} convite(s) como expirados?</span>
                <button type="button" className={botaoSecundario} onClick={() => setExpirando(false)}>Cancelar</button>
                <button type="button" className={botaoPrimario} onClick={expirar}>Confirmar</button>
              </>
            ) : (
              <button type="button" className={botaoSecundario} onClick={() => setExpirando(true)}>Marcar como expirados</button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
