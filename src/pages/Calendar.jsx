import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useCalendarioLetivo } from '../hooks/useCalendarioLetivo';
import { CALENDARIO_2027, TIPOS_CALENDARIO, itensDoCalendario, diaDeAula } from '../utils/calendario2027';

// Dados de 2026 tal como estavam hardcoded antes da migração pro Firestore
// (calendarioLetivo/{ano}). Usado só como semente pro botão "Migrar" — depois
// que o documento existir no Firestore, isso deixa de ser lido.
const SEED_2026 = {
  inicioAno: '2026-02-02',
  fimAno: '2026-12-18',
  recesso: [
    { inicio: '2026-02-14', fim: '2026-02-20', nome: 'Recesso Escolar' },
    { inicio: '2026-04-20', fim: '2026-04-20', nome: 'Recesso Escolar' },
    { inicio: '2026-06-05', fim: '2026-06-06', nome: 'Recesso Escolar' },
    { inicio: '2026-07-18', fim: '2026-07-31', nome: 'Férias Escolares' },
    { inicio: '2026-10-12', fim: '2026-10-16', nome: 'Recesso Escolar - Semana da Criança' },
    { inicio: '2026-12-13', fim: '2026-12-31', nome: 'Férias Escolares' },
  ],
  semanasProva: [
    { inicio: '2026-07-13', fim: '2026-07-17', nome: 'Semana de Prova (Listening / Speaking)' },
    { inicio: '2026-12-07', fim: '2026-12-12', nome: 'Semana de Prova (Listening / Speaking)' },
  ],
  recuperacao: [
    { inicio: '2026-12-13', fim: '2026-12-17', nome: 'Recuperação' },
  ],
  eventos: [
    { data: '2026-02-02', nome: 'Início do ano letivo' },
    { data: '2026-07-18', nome: 'Encerramento do 1º semestre' },
    { data: '2026-08-01', nome: 'Início do 2º semestre' },
    { data: '2026-12-18', nome: 'Encerramento do ano letivo' },
  ],
};

// Calendários prontos para gravar com um clique quando o ano ainda não existe.
const SEMENTES = { 2026: SEED_2026, 2027: CALENDARIO_2027 };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const ORDEM_TIPOS = ['feriado', 'recesso', 'ferias', 'avaliacao', 'recuperacao', 'evento'];
const SEM_AULA = ['feriado', 'recesso', 'ferias'];
const SEGMENTOS = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'kids', rotulo: 'Kids e Teens' },
  { id: 'adults', rotulo: 'Adults' },
];

const pad = (n) => String(n).padStart(2, '0');
const iso = (ano, mes, dia) => `${ano}-${pad(mes + 1)}-${pad(dia)}`;
const dataCurta = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const periodo = (i) => (i.inicio === i.fim ? dataCurta(i.inicio) : `${dataCurta(i.inicio)} a ${dataCurta(i.fim)}`);
const diaSemana = (s) => new Date(`${s}T12:00:00`).getDay();
const diasNoMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();
const nomeSegmento = (s) => (s === 'kids' ? 'Kids e Teens' : s === 'adults' ? 'Adults' : 'Todos os segmentos');
const vale = (item, seg) => seg === 'todos' || item.segmento === 'todos' || item.segmento === seg;
const sigla = (item, seg) => (seg === 'todos' && item.segmento !== 'todos' ? (item.segmento === 'kids' ? ' · K/T' : ' · A') : '');

export default function Calendar() {
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear() < 2027 ? 2027 : hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getFullYear() < 2027 ? 0 : hoje.getMonth());
  const [segmento, setSegmento] = useState('todos');
  const [diaEscolhido, setDiaEscolhido] = useState(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');

  const { dados, loading, salvarCalendario } = useCalendarioLetivo(ano);
  const itens = useMemo(() => itensDoCalendario(dados, ano), [dados, ano]);
  const hojeIso = iso(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

  const noDia = (data) => itens.filter((i) => vale(i, segmento) && i.inicio <= data && i.fim >= data);
  const doMes = useMemo(() => {
    const ini = iso(ano, mes, 1);
    const fim = iso(ano, mes, diasNoMes(ano, mes));
    return itens.filter((i) => vale(i, segmento) && i.inicio <= fim && i.fim >= ini)
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
  }, [itens, ano, mes, segmento]);

  const contarAulas = (seg) => {
    let n = 0;
    for (let d = 1; d <= diasNoMes(ano, mes); d++) if (diaDeAula(itens, dados, iso(ano, mes, d), seg)) n++;
    return n;
  };

  const irMes = (m) => {
    setDiaEscolhido(null);
    if (m < 0) { setAno(ano - 1); setMes(11); } else if (m > 11) { setAno(ano + 1); setMes(0); } else setMes(m);
  };

  const gravarSemente = async () => {
    setGravando(true);
    setErro('');
    try {
      await salvarCalendario(SEMENTES[ano]);
    } catch (err) {
      console.error('[Calendar] Erro ao gravar calendário letivo:', err);
      setErro('Não foi possível gravar. Confira se você está com o login de administração.');
    } finally {
      setGravando(false);
    }
  };

  // Grade do mês
  const primeiro = new Date(ano, mes, 1).getDay();
  const total = Math.ceil((primeiro + diasNoMes(ano, mes)) / 7) * 7;
  const celulas = Array.from({ length: total }, (_, i) => i - primeiro + 1);

  const lista = diaEscolhido ? noDia(diaEscolhido) : doMes;
  const kids = contarAulas('kids');
  const adults = contarAulas('adults');

  return (
    <div className="space-y-4 calendario-letivo">
      {/* Cabeçalho */}
      <section className="cl-hero rounded-su-lg px-6 py-5 text-content-on-dark">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-su-h1 font-extrabold leading-su-tight tracking-su-tight">Calendário letivo</h2>
            <p className="mt-1 text-su-base text-blues-100">Feriados, recessos, férias, avaliações e marcos do ano · Cataguases, MG</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { setAno(ano - 1); setDiaEscolhido(null); }} aria-label="Ano anterior" className="cl-ano-btn"><ChevronLeft size={20} /></button>
            <span className="cl-ano font-display font-extrabold">{ano}</span>
            <button type="button" onClick={() => { setAno(ano + 1); setDiaEscolhido(null); }} aria-label="Próximo ano" className="cl-ano-btn"><ChevronRight size={20} /></button>
          </div>
        </div>
      </section>

      {!loading && !dados && SEMENTES[ano] && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-su-md border border-subtle bg-warning-bg px-4 py-3">
          <p className="text-su-sm text-warning-fg">
            O calendário de {ano} ainda não está gravado no gestão. Enquanto não estiver, a previsão de aulas das turmas, a agenda dos professores e o LMS não enxergam os recessos de {ano}.
          </p>
          <button type="button" onClick={gravarSemente} disabled={gravando}
            className="inline-flex flex-shrink-0 items-center gap-2 rounded-su-sm bg-accent px-4 py-2 text-su-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
            {gravando && <Loader2 size={14} className="animate-spin" />}
            Gravar calendário {ano}
          </button>
          {erro && <p className="w-full text-su-sm text-danger-fg">{erro}</p>}
        </div>
      )}
      {!loading && !dados && !SEMENTES[ano] && (
        <div className="rounded-su-md border border-subtle bg-surface-card px-4 py-3 text-su-sm text-content-muted">
          O calendário letivo de {ano} ainda não foi feito. Aparecem só os feriados nacionais.
        </div>
      )}

      {/* Segmento + meses */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="cl-segmentos" role="group" aria-label="Segmento">
          {SEGMENTOS.map((s) => (
            <button key={s.id} type="button" aria-pressed={segmento === s.id}
              onClick={() => { setSegmento(s.id); setDiaEscolhido(null); }}>{s.rotulo}</button>
          ))}
        </div>
        <span className="text-su-sm text-content-muted">Clique num dia para ver o que acontece nele.</span>
      </div>
      <nav className="cl-meses" aria-label={`Meses de ${ano}`}>
        {MESES_CURTOS.map((m, i) => (
          <button key={m} type="button" aria-current={i === mes} onClick={() => irMes(i)}>{m}</button>
        ))}
      </nav>

      {/* Mês */}
      <section className="rounded-su-lg border border-subtle bg-surface-card p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="cl-numero font-display">{pad(mes + 1)}</div>
            <div>
              <p className="font-display text-su-sm font-bold text-accent">{mes < 7 ? 'Primeiro semestre' : 'Segundo semestre'}</p>
              <h3 className="font-display text-su-h2 font-extrabold leading-su-tight tracking-su-tight text-content-strong">
                {MESES[mes]} <span className="font-normal text-content-muted">{ano}</span>
              </h3>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => irMes(mes - 1)} aria-label="Mês anterior" className="cl-nav"><ChevronLeft size={22} /></button>
            <button type="button" onClick={() => irMes(mes + 1)} aria-label="Próximo mês" className="cl-nav"><ChevronRight size={22} /></button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-16 text-content-muted"><Loader2 size={18} className="animate-spin" /> Carregando calendário…</div>
        ) : (
          <div className="cl-colunas">
            <div>
              <div className="cl-semana">{DIAS.map((d) => <div key={d}>{d}</div>)}</div>
              <div className="cl-grade">
                {celulas.map((d, idx) => {
                  if (d < 1 || d > diasNoMes(ano, mes)) return <div key={idx} className="cl-dia cl-vazio" aria-hidden="true" />;
                  const data = iso(ano, mes, d);
                  const domingo = diaSemana(data) === 0;
                  const itensDia = noDia(data);
                  const fechado = itensDia
                    .filter((i) => SEM_AULA.includes(i.tipo) && (segmento !== 'todos' || i.segmento === 'todos'))
                    .sort((a, b) => ORDEM_TIPOS.indexOf(a.tipo) - ORDEM_TIPOS.indexOf(b.tipo))[0];
                  const regular = !itensDia.length && diaDeAula(itens, dados, data, segmento === 'todos' ? 'adults' : segmento);
                  const classes = ['cl-dia', domingo && 'cl-domingo', fechado && `cl-fechado cl-${fechado.tipo}`, regular && 'cl-regular', data === hojeIso && 'cl-hoje'].filter(Boolean).join(' ');
                  return (
                    <button key={idx} type="button" className={classes} aria-pressed={diaEscolhido === data}
                      aria-label={`${d} de ${MESES[mes]}${itensDia.length ? `: ${itensDia.map((i) => i.nome).join('; ')}` : ''}`}
                      onClick={() => setDiaEscolhido(diaEscolhido === data ? null : data)}>
                      <span className="cl-data">
                        {d}
                        <span className="cl-pontos">{itensDia.map((i, k) => <i key={k} className={`cl-ponto cl-${i.tipo}`} />)}</span>
                      </span>
                      {itensDia.map((i, k) => {
                        const destaque = i.inicio === data || d === 1 || domingo || i.inicio === i.fim || i.tipo === 'feriado';
                        return (
                          <span key={k} className={destaque ? `cl-rotulo cl-tag cl-${i.tipo}` : 'cl-rotulo cl-cont'}>
                            {i.curto}{sigla(i, segmento)}
                          </span>
                        );
                      })}
                    </button>
                  );
                })}
              </div>
              <div className="cl-legenda">
                {ORDEM_TIPOS.map((t) => <span key={t} className={`cl-${t}`}><i />{TIPOS_CALENDARIO[t]}</span>)}
              </div>
            </div>

            <aside className="cl-agenda">
              <h4 className="font-display text-su-h4 font-extrabold text-content-strong">
                {diaEscolhido ? `${dataCurta(diaEscolhido)} · ${DIAS[diaSemana(diaEscolhido)]}` : 'Agenda do mês'}
              </h4>
              <p className="mb-3 text-su-sm text-content-muted">
                {diaEscolhido
                  ? `Kids e Teens: ${diaDeAula(itens, dados, diaEscolhido, 'kids') ? 'aula' : 'sem aula regular'} · Adults: ${diaDeAula(itens, dados, diaEscolhido, 'adults') ? 'aula' : 'sem aula regular'}`
                  : `${lista.length} ${lista.length === 1 ? 'atividade programada' : 'atividades programadas'}`}
              </p>
              {diaEscolhido && (
                <button type="button" onClick={() => setDiaEscolhido(null)} className="mb-3 text-su-sm font-semibold text-accent underline">Ver o mês inteiro</button>
              )}
              {lista.length === 0 ? (
                <p className="rounded-su-md border border-dashed border-strong px-3 py-4 text-su-sm text-content-muted">
                  {diaEscolhido ? 'Nenhum evento neste dia.' : 'Nenhum evento especial. Aulas de acordo com os horários da turma.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {lista.map((i, k) => (
                    <li key={k} className={`cl-item cl-${i.tipo}`}>
                      <span className="cl-item-data font-display">{periodo(i)}</span>
                      <span>
                        <span className="block font-semibold text-content-strong">{i.nome}</span>
                        {i.segmento !== 'todos' && <span className="block text-su-xs font-semibold text-content-muted">{nomeSegmento(i.segmento)}</span>}
                        {i.nota && <span className="block text-su-xs text-content-muted">{i.nota}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        )}

        {!loading && dados?.inicioAno && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3">
            <div className="flex flex-wrap gap-5">
              {segmento === 'todos' && kids !== adults ? (
                <>
                  <Numero n={kids} rotulo="dias com aula · Kids e Teens" />
                  <Numero n={adults} rotulo="dias com aula · Adults" />
                </>
              ) : (
                <Numero n={segmento === 'kids' ? kids : adults} rotulo="dias com aula regular (seg–sáb)" />
              )}
            </div>
            <p className="max-w-md text-su-xs text-content-muted">A previsão inclui revisões e avaliações; não inclui domingos, recessos, feriados ou recuperação final. Não equivale à carga de cada turma.</p>
          </div>
        )}
      </section>
      <p className="flex items-center gap-2 text-su-xs text-content-muted">
        <CalendarDays size={14} /> Feriados nacionais: calendário oficial do Governo Federal. Feriados de Cataguases: conforme o calendário letivo aprovado pela direção.
      </p>
    </div>
  );
}

function Numero({ n, rotulo }) {
  return (
    <div className="flex items-center gap-2">
      <strong className="font-display text-su-h3 font-extrabold text-accent">{n}</strong>
      <span className="max-w-[9rem] text-su-xs leading-su-snug text-content-muted">{rotulo}</span>
    </div>
  );
}
