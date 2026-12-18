/**
 * Convites e envio da renovação (etapa 3 do docs/rematricula/PLANO.md).
 * Puro: monta documentos, mensagens e links; quem grava é useRenovacoes.
 *
 * O convite (`renovacoes/{codigo}`) será lido pela página pública na etapa 4
 * por quem tiver o link — por isso NÃO guarda telefone, e-mail da equipe nem
 * anotação interna. O telefone sai do cadastro do aluno só na hora de enviar;
 * o motivo de "não renovará" fica em `renovacoes-notas/{codigo}`.
 */
import { soDigitos } from './matricula';
import { STATUS, podeMudarStatus, reajustar, paraCentavos } from './renovacao';
import { CAMPANHA_PADRAO_2027 } from '../config/renovacao';

export const CAMINHO_LINK = '/renovar';
export const linkDoConvite = (origem, codigo) => `${origem}${CAMINHO_LINK}/${codigo}`;

// Campanhas criadas antes do campo existir usam o texto padrão
export const MENSAGEM_PADRAO = CAMPANHA_PADRAO_2027.mensagemWhatsApp;

/**
 * Os três textos do WhatsApp, cada um num campo da campanha. A fila escolhe
 * pelo convite (modeloDoGrupo) e a secretaria pode trocar na hora.
 */
export const MODELOS_MENSAGEM = [
  { id: 'convite', campo: 'mensagemWhatsApp', rotulo: 'Convite', ajuda: '1º envio' },
  { id: 'lembrete', campo: 'mensagemLembrete', rotulo: 'Lembrete', ajuda: 'recebeu e não abriu o link' },
  { id: 'lembreteAbriu', campo: 'mensagemLembreteAbriu', rotulo: 'Lembrete (abriu)', ajuda: 'abriu o link e não concluiu' },
];

/** Texto de um modelo na campanha; vazio ou ausente usa o padrão. */
export function textoDoModelo(campanha, id) {
  const { campo } = MODELOS_MENSAGEM.find((m) => m.id === id) || MODELOS_MENSAGEM[0];
  const salvo = campanha?.[campo];
  return salvo && String(salvo).trim() ? salvo : CAMPANHA_PADRAO_2027[campo];
}

/**
 * Modelo indicado para a família: se algum filho abriu o link sem concluir,
 * "lembreteAbriu"; se algum já recebeu antes, "lembrete"; senão, "convite".
 */
export function modeloDoGrupo(grupo) {
  const convites = (grupo?.itens || []).map((i) => i.convite);
  if (convites.some((c) => c.status === STATUS.ABERTA)) return 'lembreteAbriu';
  if (convites.some((c) => (c.enviosQtd || 0) > 0 || c.status === STATUS.ENVIADA)) return 'lembrete';
  return 'convite';
}

/** Rótulo e tom de cada situação do convite (tela e planilha). */
export const SITUACAO_CONVITE = {
  [STATUS.GERADA]: ['Gerado, não enviado', 'neutro'],
  [STATUS.ENVIADA]: ['Enviado', 'info'],
  [STATUS.ABERTA]: ['Aberto pela família', 'info'],
  [STATUS.RESPONDIDA]: ['Respondido', 'sucesso'],
  [STATUS.AGUARDANDO]: ['Aguardando regularização', 'alerta'],
  [STATUS.EFETIVADA]: ['Efetivado', 'sucesso'],
  [STATUS.NAO_RENOVARA]: ['Não renovará', 'alerta'],
  [STATUS.EXPIRADA]: ['Expirado', 'neutro'],
  [STATUS.CANCELADA]: ['Cancelado', 'neutro'],
};

const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const isoDoDia = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

/**
 * Prazo dito como gente fala: "hoje (17/12)", "amanhã (18/12)" ou
 * "sexta-feira, 19/12". `hoje` é o dia de Brasília.
 */
export function prazoPorExtenso(iso, hoje = new Date()) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'o fim da campanha';
  const curto = `${m[3]}/${m[2]}`;
  const dHoje = isoDoDia(hoje);
  const amanha = isoDoDia(new Date(new Date(`${dHoje}T12:00:00Z`).getTime() + 864e5));
  if (iso === dHoje) return `hoje (${curto})`;
  if (iso === amanha) return `amanhã (${curto})`;
  const semana = DIAS_SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()];
  return `${semana}, ${curto}`;
}

const pct = (v) => `${String(v ?? 0).replace('.', ',')}%`;
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';

/** Idade completa na data `hoje`; null sem data de nascimento legível. */
export function idade(dataNascimento, hoje = new Date()) {
  const m = String(dataNascimento || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [a, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let anos = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) anos -= 1;
  return anos;
}

/**
 * Documento do convite. `linha` vem de montarLinhas (painel).
 * Valores em centavos, com o sufixo no nome do campo para não haver dúvida.
 */
export function montarConvite({ codigo, student, linha, campanha, por, agora = Date.now(), status = STATUS.GERADA }) {
  const anos = idade(student.dataNascimento, new Date(agora));
  return {
    codigo,
    anoLetivo: campanha.anoLetivo,
    studentId: student.id,
    alunoNome: student.name || '',
    responsavelNome: student.responsibleName || '',
    menorDeIdade: anos == null ? Boolean(student.responsibleName) : anos < 18,
    cursoAtual: linha.curso,
    turmasAtuais: linha.turmas,
    mensalidadeAtualCentavos: linha.mensalidadeAtual,
    mensalidadeBaseCentavos: linha.mensalidadeAtual,
    mensalidadeNovaCentavos: linha.mensalidadeNova,
    ...(linha.pagamentoAtual ? { pagamentoAtual: linha.pagamentoAtual } : {}),
    parcelasAntigas: linha.antigas,
    temPendencia: linha.pendencia.quantidade > 0,
    revisarValor: linha.revisarValor,
    // irmão reconhecido pelo painel já nasce com o desconto (18/12/2026);
    // a secretaria pode desligar no ícone de irmão
    descontoIrmao: Boolean(linha.irmaos?.length),
    ...(linha.bolsaPct > 0 ? { bolsaPct: linha.bolsaPct } : {}),
    status,
    enviosQtd: 0,
    historico: [{ evento: status, em: agora, por: por || null }],
    criadaEm: agora,
    criadaPor: por || null,
  };
}

/**
 * Convite que vale para cada aluno no ano: o mais recente que não foi
 * cancelado nem expirou. Devolve Map studentId → convite.
 */
export function convitePorAluno(convites = []) {
  const mapa = new Map();
  [...convites]
    .filter((c) => c.status !== STATUS.CANCELADA && c.status !== STATUS.EXPIRADA)
    .sort((a, b) => (a.criadaEm || 0) - (b.criadaEm || 0))
    .forEach((c) => mapa.set(c.studentId, c));
  return mapa;
}

/** Valores e marcações só mudam antes de a família responder. */
export const podeAjustar = (convite) => [STATUS.GERADA, STATUS.ENVIADA, STATUS.ABERTA].includes(convite?.status);

/**
 * Convite gerado antes da correção de 17/12/2026 com o valor do ano (à vista ou
 * semestralidade) no lugar da mensalidade. `l` = linha do painel com o convite.
 */
export const conviteComValorDoAno = (l) => Boolean(
  l?.pagamentoAtual && l.convite && !l.convite.pagamentoAtual &&
  l.convite.mensalidadeBaseCentavos === l.pagamentoAtual.valorPagamento
);

/** Pode entrar na fila de envio (gerado, já enviado ou aberto, sem resposta). */
export const podeEnviar = (convite) => [STATUS.GERADA, STATUS.ENVIADA, STATUS.ABERTA].includes(convite?.status);

/** Patch de um envio: status vai a "enviada" (se ainda não abriu) e conta o envio. */
export function patchEnvio(convite, { agora = Date.now(), por, canal = 'whatsapp' } = {}) {
  const status = convite.status === STATUS.GERADA ? STATUS.ENVIADA : convite.status;
  return {
    status,
    enviadaEm: agora,
    enviosQtd: (convite.enviosQtd || 0) + 1,
    entradaHistorico: { evento: 'enviada', canal, em: agora, por: por || null },
  };
}

/**
 * Patch de nova mensalidade base (VIP, In Company, ajuste da secretaria).
 * `linha` (opcional, do painel): se o aluno pagou o ano de uma vez, o convite
 * passa a guardar a mensalidade equivalente e como foi pago — corrige convites
 * gerados antes de 17/12/2026 com o valor do ano no lugar da mensalidade.
 */
export function patchMensalidadeBase(convite, baseReais, campanha, { agora = Date.now(), por, linha = null } = {}) {
  if (!podeAjustar(convite)) throw new Error('A família já respondeu: o valor não pode mais mudar.');
  const base = paraCentavos(baseReais);
  if (!(base > 0)) throw new Error('Informe um valor maior que zero.');
  return {
    ...(linha?.pagamentoAtual
      ? { pagamentoAtual: linha.pagamentoAtual, mensalidadeAtualCentavos: linha.mensalidadeAtual }
      : {}),
    mensalidadeBaseCentavos: base,
    mensalidadeNovaCentavos: reajustar(base, campanha.reajustePct, campanha.arredondamento),
    revisarValor: false,
    entradaHistorico: { evento: 'valor_ajustado', de: convite.mensalidadeBaseCentavos, para: base, em: agora, por: por || null },
  };
}

/**
 * Patch de "não renovará" (o motivo usa a mesma lista do cancelamento).
 * Motivo e observação são internos: vão em `nota` (gravada em
 * `renovacoes-notas/{codigo}`, só a equipe lê), nunca no convite.
 */
export function patchNaoRenovara(convite, { motivo, observacao = '', agora = Date.now(), por } = {}) {
  if (!motivo) throw new Error('Informe o motivo.');
  if (!podeMudarStatus(convite.status, STATUS.NAO_RENOVARA)) throw new Error('Este convite já foi efetivado ou encerrado.');
  return {
    status: STATUS.NAO_RENOVARA,
    entradaHistorico: { evento: STATUS.NAO_RENOVARA, em: agora, por: por || null },
    nota: {
      codigo: convite.codigo, anoLetivo: convite.anoLetivo, studentId: convite.studentId,
      motivo, observacao: String(observacao || '').trim(), em: agora, por: por || null,
    },
  };
}

/**
 * Aluno que avisou que não renova antes de receber convite: o convite já
 * nasce como "não renovará" (fica registrado e pode ser desfeito).
 * @returns {{ convite, nota }}
 */
export function conviteNaoRenovara({ motivo, observacao, ...dados }) {
  const convite = montarConvite(dados);
  const { entradaHistorico, nota, ...campos } = patchNaoRenovara(convite, { motivo, observacao, agora: dados.agora, por: dados.por });
  return { convite: { ...convite, ...campos, historico: [...convite.historico, entradaHistorico] }, nota };
}

/** Desfaz o "não renovará": o convite volta a "gerada" e a nota é apagada (nota: null). */
export function patchDesfazerNaoRenovara(convite, { agora = Date.now(), por } = {}) {
  if (!podeMudarStatus(convite.status, STATUS.GERADA)) throw new Error('Não há "não renovará" para desfazer.');
  return {
    status: STATUS.GERADA,
    entradaHistorico: { evento: 'nao_renovara_desfeito', em: agora, por: por || null },
    nota: null,
  };
}

/** Patch do desconto de irmão (liga/desliga), só antes da resposta. */
export function patchIrmao(convite, ligado, { agora = Date.now(), por } = {}) {
  if (!podeAjustar(convite)) throw new Error('A família já respondeu: o desconto não pode mais mudar.');
  return {
    descontoIrmao: Boolean(ligado),
    // escolha da secretaria: o "aplicar desconto de irmão" em lote não mexe mais
    descontoIrmaoManual: true,
    entradaHistorico: { evento: ligado ? 'irmao_marcado' : 'irmao_desmarcado', em: agora, por: por || null },
  };
}

/**
 * Convites ainda sem resposta de irmãos reconhecidos que estão sem o desconto
 * (gerados antes de 18/12/2026 ou irmão cadastrado depois). Não inclui quem a
 * secretaria desligou à mão. `linhas` = linhas do painel (com `convite`).
 */
export const irmaosSemDesconto = (linhas = []) => linhas.filter((l) =>
  l.irmaos?.length && l.convite && podeAjustar(l.convite) && !l.convite.descontoIrmao && !l.convite.descontoIrmaoManual);

export function patchIrmaoAutomatico(convite, { agora = Date.now(), por } = {}) {
  if (!podeAjustar(convite)) throw new Error('A família já respondeu: o desconto não pode mais mudar.');
  return { descontoIrmao: true, entradaHistorico: { evento: 'irmao_reconhecido', em: agora, por: por || null } };
}

/**
 * Desconto especial da secretaria (% livre, 0 tira). Não acumula com os
 * outros: vale o maior (descontoAplicavel). O motivo é interno: vai em
 * `renovacoes-notas/{codigo}-desconto`, nunca no convite (que a família lê).
 */
export function patchDescontoEspecial(convite, pct, motivo, { agora = Date.now(), por } = {}) {
  if (!podeAjustar(convite)) throw new Error('A família já respondeu: o desconto não pode mais mudar.');
  const valor = Math.round(Number(String(pct).replace(',', '.')) * 100) / 100;
  if (!(valor >= 0 && valor <= 100)) throw new Error('O desconto deve ficar entre 0% e 100%.');
  const texto = String(motivo || '').trim();
  if (valor > 0 && !texto) throw new Error('Informe o motivo do desconto.');
  return {
    descontoEspecialPct: valor,
    entradaHistorico: { evento: valor > 0 ? 'desconto_especial' : 'desconto_especial_retirado', pct: valor, em: agora, por: por || null },
    notaDesconto: valor > 0
      ? { anoLetivo: convite.anoLetivo, studentId: convite.studentId, conviteCodigo: convite.codigo, motivo: texto, pct: valor, em: agora, por: por || null }
      : null,
  };
}

// ── WhatsApp ───────────────────────────────────────────────────────────────

/**
 * Link do WhatsApp. Aceita o número com ou sem 55 e com máscara; sem número
 * válido, abre o WhatsApp para a pessoa escolher o contato.
 */
export function urlWhatsApp(telefone, mensagem) {
  let tel = soDigitos(telefone);
  if (tel.length === 10 || tel.length === 11) tel = `55${tel}`;
  const valido = tel.length >= 12 && tel.length <= 13;
  return `https://wa.me/${valido ? tel : ''}?text=${encodeURIComponent(mensagem)}`;
}

/**
 * Agrupa por telefone: irmãos com o mesmo número recebem UMA mensagem.
 * @param {Array<{ convite, telefone, responsavel }>} itens
 */
export function gruposDeEnvio(itens = []) {
  const grupos = new Map();
  const semTelefone = [];
  itens.forEach((item) => {
    const chave = soDigitos(item.telefone);
    if (chave.length < 10) { semTelefone.push(item); return; }
    grupos.set(chave, [...(grupos.get(chave) || []), item]);
  });
  return {
    grupos: [...grupos.entries()].map(([chave, lista]) => ({
      chave,
      telefone: lista[0].telefone,
      responsavel: lista[0].responsavel || lista[0].convite.alunoNome,
      itens: lista,
    })),
    semTelefone,
  };
}

/** Texto da mensagem de um grupo (um link por aluno). */
export function mensagemDoGrupo({ modelo, grupo, campanha, origem, hoje = new Date() }) {
  const nomes = grupo.itens.map((i) => primeiroNome(i.convite.alunoNome));
  const alunos = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0];
  const links = grupo.itens.length > 1
    ? grupo.itens.map((i) => `${primeiroNome(i.convite.alunoNome)}: ${linkDoConvite(origem, i.convite.codigo)}`).join('\n')
    : linkDoConvite(origem, grupo.itens[0].convite.codigo);
  return (modelo || MENSAGEM_PADRAO)
    .replaceAll('{responsavel}', primeiroNome(grupo.responsavel))
    .replaceAll('{alunos}', alunos)
    .replaceAll('{ano}', String(campanha.anoLetivo))
    .replaceAll('{prazo}', dataBR(campanha.encerramento) || 'o fim da campanha')
    .replaceAll('{dia_prazo}', prazoPorExtenso(campanha.encerramento, hoje))
    .replaceAll('{desconto}', pct(campanha.descontoRenovacaoNoPrazo?.pct))
    .replaceAll('{links}', links);
}

// ── Planilha ───────────────────────────────────────────────────────────────

const celula = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV para o Excel em português (separador ";" e BOM para os acentos). */
export function csvConvites(linhas) {
  const cab = ['Aluno', 'Responsável', 'Telefone', 'Curso', 'Mensalidade atual', 'Mensalidade nova', 'Status',
    'Plano escolhido', 'Pagamento', 'Vencimento', 'Respondido em', 'Link'];
  const corpo = linhas.map((l) => [
    l.aluno, l.responsavel, l.telefone, l.curso,
    (l.mensalidadeAtual / 100).toFixed(2).replace('.', ','),
    (l.mensalidadeNova / 100).toFixed(2).replace('.', ','),
    l.status,
    l.plano || '', l.forma || '', l.dia ? `dia ${l.dia}` : '', l.respondidaEm || '',
    l.link,
  ].map(celula).join(';'));
  const BOM = String.fromCharCode(0xfeff);
  return `${BOM}${[cab.join(';'), ...corpo].join('\r\n')}`;
}
