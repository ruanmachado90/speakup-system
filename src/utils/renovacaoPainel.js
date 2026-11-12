/**
 * Painel "Renovação" (etapa 2): monta a lista de alunos com os valores da
 * campanha, filtra, resume e valida a configuração. Puro — a tela só exibe.
 * Regras de dinheiro em utils/renovacao.js; plano em docs/rematricula/PLANO.md.
 */
import {
  paraCentavos, reajustar, calcularPlano, planoDaCampanha, contratoVaiAte, parcelasAntigasDoAno,
  pendencias, grupoDoCurso, precisaRevisarValor, telefoneDeEnvio, irmaosPorResponsavel,
  pagamentoDoAnoInteiro, descontoAplicavel, descontosExtras,
} from './renovacao';

const idDoMembro = (m) => (m && typeof m === 'object' ? m.id : m);
const normalizar = (s) => String(s || '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

/**
 * 12x renovando no prazo pelo que está NO CONVITE (base ajustada, irmão,
 * bolsa, desconto especial): é o que a família vê. Sem convite, vale o
 * `parcela12NoPrazo` da linha (cadastro).
 */
export function parcela12DoConvite(convite, campanha) {
  const plano12 = campanha.planos.find((p) => p.meses.length === 12);
  const nova = convite.mensalidadeNovaCentavos
    ?? reajustar(convite.mensalidadeBaseCentavos, campanha.reajustePct, campanha.arredondamento);
  if (!plano12) return nova;
  return calcularPlano({
    mensalidadeCentavos: nova,
    plano: plano12,
    desconto: descontoAplicavel({
      campanha,
      planoId: plano12.id,
      respondidaEm: null,
      noPrazoGarantido: (campanha.descontoRenovacaoNoPrazo?.pct || 0) > 0,
      irmao: Boolean(convite.descontoIrmao),
      extras: descontosExtras(convite),
    }),
  }).valorPagamento;
}

/**
 * Como o aluno paga hoje: dia do vencimento da parcela mais recente e a forma
 * da última parcela paga (base da renovação automática; null se não souber).
 */
export function pagamentoHabitual(parcelas = []) {
  const validas = parcelas.filter((p) => p.status !== 'cancelada' && /^\d{4}-\d{2}-\d{2}/.test(String(p.dueDate || '')));
  const porData = (a, b) => String(b.dueDate).localeCompare(String(a.dueDate));
  const ultima = [...validas].sort(porData)[0];
  const paga = validas.filter((p) => p.status === 'Pago' && p.paymentMethod).sort(porData)[0];
  return {
    dia: ultima ? Number(String(ultima.dueDate).slice(8, 10)) : null,
    forma: paga ? paga.paymentMethod : null,
  };
}

/**
 * Uma linha por aluno ATIVO, ordenada por nome.
 * Nada aqui grava: é o que a secretaria confere antes de qualquer envio.
 */
export function montarLinhas({ students = [], payments = [], turmas = [], campanha, hoje = new Date() }) {
  const ativos = students.filter((s) => s.status === 'ativo');

  const parcelasPorAluno = new Map();
  payments.forEach((p) => {
    if (!p.studentId) return;
    parcelasPorAluno.set(p.studentId, [...(parcelasPorAluno.get(p.studentId) || []), p]);
  });

  const turmasPorAluno = new Map();
  turmas.forEach((t) => (t.alunosIds || []).forEach((m) => {
    const id = idDoMembro(m);
    if (id) turmasPorAluno.set(id, [...(turmasPorAluno.get(id) || []), t.nome || '(turma sem nome)']);
  }));

  const irmaos = irmaosPorResponsavel(ativos);
  const nomePorId = new Map(ativos.map((s) => [s.id, s.name]));
  const ano = campanha.anoLetivo;
  const pctNoPrazo = campanha.descontoRenovacaoNoPrazo?.pct || 0;
  const plano12 = campanha.planos.find((p) => p.meses.length === 12);

  return ativos.map((s) => {
    const parcelas = parcelasPorAluno.get(s.id) || [];
    // Pagou o ano de uma vez: `fee` é o valor do ano, não a mensalidade.
    const doAnoInteiro = pagamentoDoAnoInteiro(s, parcelas, campanha);
    // Bolsista (18/12): a renovação parte do valor cheio e a bolsa entra como
    // desconto. Sem o valor cheio no cadastro não dá para saber se `fee` já
    // tem a bolsa: fica sem bolsa e cai em "Revisar valor".
    const bolsaCadastro = Math.min(100, Number(s.bolsaPct) || 0);
    const valorCheio = Number(s.valorCheio) || 0;
    const bolsaSemValorCheio = bolsaCadastro > 0 && !(valorCheio > 0);
    const bolsaPct = bolsaCadastro > 0 && valorCheio > 0 ? bolsaCadastro : 0;
    const atual = bolsaPct ? paraCentavos(valorCheio) : doAnoInteiro ? doAnoInteiro.mensalidade : paraCentavos(s.fee);
    const nova = reajustar(atual, campanha.reajustePct, campanha.arredondamento);
    const antigas = parcelasAntigasDoAno(parcelas, ano);
    const ate = contratoVaiAte(parcelas);
    const grupo = grupoDoCurso(s.course);
    return {
      id: s.id,
      nome: s.name || '(sem nome)',
      responsavel: s.responsibleName || '',
      telefone: telefoneDeEnvio(s),
      curso: String(s.course || '').trim(),
      grupo,
      turmas: turmasPorAluno.get(s.id) || [],
      mensalidadeAtual: atual,
      mensalidadeNova: nova,
      // { pagamentos, valorPagamento, descontoPct, rotulo } de quem pagou o ano de uma vez
      pagamentoAtual: doAnoInteiro
        ? { pagamentos: doAnoInteiro.pagamentos, valorPagamento: doAnoInteiro.valorPagamento, descontoPct: doAnoInteiro.descontoPct, rotulo: doAnoInteiro.rotulo }
        : null,
      bolsaPct,
      bolsaSemValorCheio,
      // 12x com o maior desconto que se aplica (renovação no prazo, irmão, bolsa)
      parcela12NoPrazo: plano12
        ? calcularPlano({
          mensalidadeCentavos: nova,
          plano: plano12,
          desconto: descontoAplicavel({ campanha, planoId: plano12.id, respondidaEm: null, noPrazoGarantido: pctNoPrazo > 0, irmao: Boolean(irmaos[s.id]), extras: descontosExtras({ bolsaPct }) }),
        }).valorPagamento
        : nova,
      habitual: pagamentoHabitual(parcelas),
      contratoAte: ate,
      contratoInvadeAno: Boolean(ate && ate >= `${ano}-01`),
      antigas: { cancelar: antigas.cancelar.length, bloqueiam: antigas.bloqueiam.length },
      pendencia: pendencias(parcelas, hoje),
      revisarValor: precisaRevisarValor(bolsaPct ? { ...s, fee: valorCheio } : s, campanha) || bolsaSemValorCheio,
      irmaos: (irmaos[s.id] || []).map((id) => nomePorId.get(id)).filter(Boolean),
      sugerido: grupo === 'kids' || grupo === 'teens',
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export const GRUPOS_FILTRO = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'kids', rotulo: 'Kids' },
  { id: 'teens', rotulo: 'Teens' },
  { id: 'reforco', rotulo: 'Reforço' },
  { id: 'adulto', rotulo: 'Adultos e VIP' },
  { id: 'sem_curso', rotulo: 'Sem curso' },
];

// ── Respostas das famílias ─────────────────────────────────────────────────

/**
 * Em que pé está a família, do ponto de vista da secretaria. Respondida,
 * aguardando regularização e efetivada contam como "respondeu".
 */
export function situacaoResposta(convite) {
  switch (convite?.status) {
    case undefined: return 'sem_convite';
    case 'gerada': return 'nao_enviado';
    case 'enviada': return 'enviado';
    case 'aberta': return 'abriu';
    case 'respondida':
    case 'aguardando_regularizacao':
    case 'efetivada': return 'respondeu';
    case 'nao_renovara': return 'nao_renova';
    default: return 'outros'; // expirada, cancelada
  }
}

export const SITUACOES_FILTRO = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'respondeu', rotulo: 'Responderam' },
  { id: 'automatica', rotulo: 'Renovação automática' },
  { id: 'abriu', rotulo: 'Abriram, sem resposta' },
  { id: 'enviado', rotulo: 'Enviado, não abriram' },
  { id: 'nao_enviado', rotulo: 'Gerado, não enviado' },
  { id: 'sem_convite', rotulo: 'Sem convite' },
  { id: 'nao_renova', rotulo: 'Não renovam' },
  { id: 'outros', rotulo: 'Expirados/cancelados' },
];

/** Contagem por situação de resposta (para os chips). */
export const contarPorSituacao = (linhas) => linhas.reduce((acc, l) => {
  const s = situacaoResposta(l.convite);
  const extra = ehRenovacaoAutomatica(l) ? { automatica: (acc.automatica || 0) + 1 } : {};
  return { ...acc, ...extra, [s]: (acc[s] || 0) + 1, todas: (acc.todas || 0) + 1 };
}, {});

/** ms de um horário do Firestore (Timestamp, {seconds}) ou número. */
export function emMs(v) {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.seconds === 'number') return v.seconds * 1000;
  return null;
}

const diaBR = (ms) => (ms == null ? null : new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }));

/**
 * O que a família escolheu, pronto para a tela e a planilha; null se ainda
 * não respondeu. `plano` usa o rótulo da campanha (cai no id se sumiu).
 */
export function resumoResposta(convite, campanha) {
  const r = convite?.resposta;
  if (!r) return null;
  const plano = (campanha?.planos || []).find((p) => p.id === r.planoId);
  const ms = emMs(r.respondidaEm);
  return {
    plano: plano?.rotulo || r.planoId || '',
    forma: r.formaPagamento || '',
    dia: r.diaVencimento || null,
    respondidaEm: ms,
    respondidaEmBR: diaBR(ms),
    automatica: r.canal === 'automatica',
  };
}

/** Renovação confirmada pela secretaria sem a família responder o link. */
export const ehRenovacaoAutomatica = (l) => l.convite?.resposta?.canal === 'automatica';

const SEM_REVISAO = ['nao_renovara', 'cancelada', 'expirada'];

/**
 * Ainda falta conferir o valor? Com convite, vale o do convite (a secretaria
 * ajusta no lápis e a marca some); sem convite, o cálculo do cadastro.
 */
export const precisaRevisar = (l) => (l.convite
  ? Boolean(l.convite.revisarValor) && !SEM_REVISAO.includes(l.convite.status)
  : Boolean(l.revisarValor));

/** Dia (dd/mm/aaaa) em que a família abriu o link, se abriu. */
export const abertoEmBR = (convite) => diaBR(emMs(convite?.abertaEm));

/**
 * @param {Array} linhas
 * @param {{ busca?, grupo?, situacao?, soPendencia?, soRevisar?, soContrato?, soSelecionados?, selecionados? }} f
 */
export function filtrarLinhas(linhas, f = {}) {
  const termos = normalizar(f.busca).split(/\s+/).filter(Boolean);
  return linhas.filter((l) => {
    if (f.grupo && f.grupo !== 'todos' && l.grupo !== f.grupo) return false;
    if (f.situacao === 'automatica') { if (!ehRenovacaoAutomatica(l)) return false; }
    else if (f.situacao && f.situacao !== 'todas' && situacaoResposta(l.convite) !== f.situacao) return false;
    if (f.soPendencia && !l.pendencia.quantidade) return false;
    if (f.soRevisar && !precisaRevisar(l)) return false;
    if (f.soContrato && !l.contratoInvadeAno) return false;
    if (f.soSelecionados && !f.selecionados?.has(l.id)) return false;
    if (f.soSemConvite && l.convite) return false;
    if (termos.length) {
      const texto = normalizar(`${l.nome} ${l.responsavel} ${l.curso} ${l.turmas.join(' ')}`);
      if (!termos.every((t) => texto.includes(t))) return false;
    }
    return true;
  });
}

/** Contagem por grupo (para os chips de filtro). */
export const contarPorGrupo = (linhas) => linhas.reduce(
  (acc, l) => ({ ...acc, [l.grupo]: (acc[l.grupo] || 0) + 1, todos: (acc.todos || 0) + 1 }), {}
);

/** Indicadores do topo do painel. */
export function resumoPainel(linhas, selecionados = new Set()) {
  const sel = linhas.filter((l) => selecionados.has(l.id));
  return {
    ativos: linhas.length,
    kidsTeens: linhas.filter((l) => l.sugerido).length,
    selecionados: sel.length,
    contratoInvadeAno: linhas.filter((l) => l.contratoInvadeAno).length,
    comPendencia: linhas.filter((l) => l.pendencia.quantidade).length,
    revisarValor: linhas.filter(precisaRevisar).length,
    // receita do ano no valor cheio (12 × nova) dos selecionados, antes de descontos
    receitaCheiaSelecionados: sel.reduce((s, l) => s + (l.convite?.mensalidadeNovaCentavos ?? l.mensalidadeNova) * 12, 0),
    // convites (etapa 3): `l.convite` vem da página; sem ele, tudo zero
    convitesGerados: linhas.filter((l) => l.convite && l.convite.status !== 'nao_renovara').length,
    convitesEnviados: linhas.filter((l) => l.convite?.enviosQtd > 0).length,
    naoRenovam: linhas.filter((l) => l.convite?.status === 'nao_renovara').length,
    // respostas das famílias (pedido da secretaria, 21/11)
    responderam: linhas.filter((l) => situacaoResposta(l.convite) === 'respondeu').length,
    automaticas: linhas.filter(ehRenovacaoAutomatica).length,
    abriramSemResponder: linhas.filter((l) => situacaoResposta(l.convite) === 'abriu').length,
    enviadosSemAbrir: linhas.filter((l) => situacaoResposta(l.convite) === 'enviado').length,
    // efetivação (etapa 5); respondidas + aguardando + efetivadas = responderam
    respondidas: linhas.filter((l) => l.convite?.status === 'respondida').length,
    aguardando: linhas.filter((l) => l.convite?.status === 'aguardando_regularizacao').length,
    efetivadas: linhas.filter((l) => l.convite?.status === 'efetivada').length,
    receitaContratada: linhas.reduce((s, l) => s + (l.convite?.status === 'efetivada' ? l.convite.efetivacao?.valores?.total || 0 : 0), 0),
  };
}

// ── Configuração ───────────────────────────────────────────────────────────

const ehData = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T12:00:00`).getTime());
const ehPct = (v, max = 100) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

/** Erros da configuração (vazio = pode salvar). Mensagens prontas para a tela. */
export function validarCampanha(c) {
  const erros = [];
  if (!ehPct(c.reajustePct, 50)) erros.push('Reajuste deve ficar entre 0% e 50%.');
  if (!['centavos', 'real'].includes(c.arredondamento)) erros.push('Arredondamento inválido.');

  const planos = c.planos || [];
  if (!planos.length) erros.push('É preciso ao menos um plano.');
  if (new Set(planos.map((p) => p.id)).size !== planos.length) erros.push('Há planos repetidos.');
  planos.forEach((p) => {
    if (!p.meses?.length || 12 % p.meses.length !== 0) erros.push(`${p.rotulo || p.id}: o nº de pagamentos precisa dividir 12.`);
    if (!ehPct(p.descontoPct)) erros.push(`${p.rotulo || p.id}: desconto entre 0% e 100%.`);
  });

  const noPrazo = c.descontoRenovacaoNoPrazo || {};
  if (!ehPct(noPrazo.pct)) erros.push('Desconto de renovação no prazo entre 0% e 100%.');
  (noPrazo.planos || []).forEach((id) => {
    let plano;
    try { plano = planoDaCampanha(c, id); } catch { erros.push(`Desconto de renovação aponta para um plano que não existe (${id}).`); return; }
    // Desconto próprio do plano igual ou maior vence sempre (nenhum acumula)
    // e não tem condição: a regra de pagar a 1ª até a data-limite sumiria.
    if (noPrazo.pct > 0 && plano.descontoPct >= noPrazo.pct) {
      erros.push(`${plano.rotulo || plano.id}: o desconto próprio do plano (${plano.descontoPct}%) anula o de renovação no prazo (${noPrazo.pct}%). Deixe o plano em 0% ou com menos que ${noPrazo.pct}%.`);
    }
  });
  if (noPrazo.primeiraParcelaPagaAte && !ehData(noPrazo.primeiraParcelaPagaAte)) erros.push('Data-limite de pagamento da 1ª parcela inválida.');
  if (!ehPct(c.descontoIrmao?.pct ?? 0)) erros.push('Desconto de irmão entre 0% e 100%.');

  if (!(c.formasPagamento || []).length) erros.push('Escolha ao menos uma forma de pagamento.');
  const dias = c.diasVencimento || [];
  if (!dias.length) erros.push('Escolha ao menos um dia de vencimento.');
  if (dias.some((d) => !Number.isInteger(d) || d < 1 || d > 28)) erros.push('Dias de vencimento entre 1 e 28.');

  if (c.abertura && !ehData(c.abertura)) erros.push('Data de abertura inválida.');
  if (c.encerramento && !ehData(c.encerramento)) erros.push('Data de encerramento inválida.');
  if (ehData(c.abertura) && ehData(c.encerramento) && c.abertura > c.encerramento) erros.push('A abertura precisa vir antes do encerramento.');
  if (c.status === 'aberta' && !(ehData(c.abertura) && ehData(c.encerramento))) erros.push('Para abrir a campanha, defina abertura e encerramento.');

  const faixa = c.faixaMensalidadeRegular || {};
  if (faixa.min != null && faixa.max != null && Number(faixa.min) > Number(faixa.max)) erros.push('Na faixa de mensalidade regular, o mínimo passa do máximo.');
  [['mensagemWhatsApp', 'do convite'], ['mensagemLembrete', 'do lembrete'], ['mensagemLembreteAbriu', 'do lembrete (abriu)']].forEach(([campo, nome]) => {
    const t = c[campo];
    if (t != null && String(t).trim() && !String(t).includes('{links}')) erros.push(`A mensagem ${nome} precisa conter {links}, onde entra o link de cada aluno.`);
  });
  const zap = String(c.paginaFamilia?.whatsapp || '').replace(/\D/g, '');
  if (zap && ![10, 11, 12, 13].includes(zap.length)) erros.push('WhatsApp da secretaria: informe DDD e número, como (32) 99999-9999.');
  return erros;
}
